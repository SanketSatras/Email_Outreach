import { executeCampaignBatch } from '../services/campaignService.js';
import Contact from '../models/Contact.js';
import EmailTracking from '../models/EmailTracking.js';
import { scrapeContactDetails, searchPublicContactsByKeyword } from '../services/scraper.js';
import ActivityLog from '../models/ActivityLog.js';
import xlsx from 'xlsx';
import { BadRequestError, NotFoundError } from '../middleware/errorHandler.js';
import { cleanCompanyName } from '../utils/cleaner.js';
import { scheduleClusterDumpSave } from '../config/db.js';
import fs from 'fs';

/**
 * Get contacts with search, sorting, filtering, and pagination
 */
export const getContacts = async (req, res, next) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      sortBy = 'createdAt', 
      sortOrder = 'desc', 
      search = '', 
      category = '', 
      country = '', 
      status = '' 
    } = req.query;

    // Auto-claim any existing contacts in the database for the active user
    if (req.user && req.user.id) {
      await Contact.updateMany({ userId: { $ne: req.user.id } }, { userId: req.user.id });
    }

    const query = {};

    // Search filter across fields
    if (search) {
      query.$or = [
        { companyName: { $regex: search, $options: 'i' } },
        { contactPerson: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { website: { $regex: search, $options: 'i' } },
        { country: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } }
      ];
    }

    // Specific field filters
    if (category) query.category = category;
    if (country) query.country = country;
    if (status) query.status = status;

    const count = await Contact.countDocuments(query);
    const rawContacts = await Contact.find(query)
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Fetch tracking details for returned contacts
    const contactIds = rawContacts.map(c => c._id);
    const trackings = await EmailTracking.find({ leadId: { $in: contactIds } });

    const contacts = rawContacts.map(c => {
      const obj = c.toObject();
      obj.companyName = cleanCompanyName(obj.companyName);

      // Find matching tracking records
      const cTrackings = trackings.filter(t => t.leadId.toString() === c._id.toString());
      const openedTracking = cTrackings.find(t => t.opened) || cTrackings[0];

      if (openedTracking) {
        obj.tracking = {
          opened: openedTracking.opened,
          firstOpenedAt: openedTracking.firstOpenedAt,
          lastOpenedAt: openedTracking.lastOpenedAt,
          openCount: cTrackings.reduce((sum, t) => sum + (t.openCount || 0), 0),
          ipAddress: openedTracking.ipAddress,
          country: openedTracking.country,
          city: openedTracking.city,
          region: openedTracking.region,
          browser: openedTracking.browser,
          operatingSystem: openedTracking.operatingSystem,
          deviceType: openedTracking.deviceType
        };
      } else {
        obj.tracking = {
          opened: false,
          firstOpenedAt: null,
          lastOpenedAt: null,
          openCount: 0,
          ipAddress: '',
          country: '—',
          city: '—',
          region: '—',
          browser: '—',
          operatingSystem: '—',
          deviceType: '—'
        };
      }

      return obj;
    });

    // Get unique categories and countries for filter dropdowns
    const rawCategories = await Contact.distinct('category');
    const uniqueCountries = await Contact.distinct('country');

    const normalizedCategoriesMap = new Map();
    rawCategories.filter(Boolean).forEach(cat => {
      const lower = cat.toLowerCase();
      if (!normalizedCategoriesMap.has(lower)) {
        const titleCase = cat.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
        normalizedCategoriesMap.set(lower, titleCase);
      }
    });
    const uniqueCategories = Array.from(normalizedCategoriesMap.values());

    res.status(200).json({
      success: true,
      contacts,
      pagination: {
        total: count,
        pages: Math.ceil(count / limit),
        currentPage: Number(page),
        limit: Number(limit)
      },
      filters: {
        categories: uniqueCategories,
        countries: uniqueCountries.filter(Boolean)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Add contact manually
 */
export const createContact = async (req, res, next) => {
  try {
    const { companyName, contactPerson, email, website, country, category, status } = req.body;

    if (!companyName || !email) {
      return next(new BadRequestError('Company Name and Email are required.'));
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return next(new BadRequestError('Invalid email format.'));
    }

    // Duplicate check per user
    const duplicate = await Contact.findOne({ email: email.toLowerCase(), userId: req.user.id });
    if (duplicate) {
      if (duplicate.status === 'Contacted') {
        return next(new BadRequestError(`This email (${email}) has ALREADY BEEN CONTACTED (Company: ${duplicate.companyName}).`));
      }
      return next(new BadRequestError('A contact with this email already exists in your list.'));
    }

    const contact = await Contact.create({
      companyName,
      contactPerson,
      email: email.toLowerCase(),
      website,
      country,
      category: category || 'General',
      status: status || 'Active',
      userId: req.user.id
    });

    await ActivityLog.create({
      userId: req.user.id,
      action: 'CONTACT_CREATED',
      details: `Created contact ${companyName} (${email})`
    });

    scheduleClusterDumpSave();
    res.status(201).json({ success: true, contact });
  } catch (error) {
    next(error);
  }
};

/**
 * Update contact details
 */
export const updateContact = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { companyName, contactPerson, email, website, country, category, status } = req.body;

    const contact = await Contact.findOne({ _id: id, userId: req.user.id });
    if (!contact) {
      return next(new NotFoundError('Contact not found.'));
    }

    if (email && email.toLowerCase() !== contact.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return next(new BadRequestError('Invalid email format.'));
      }
      
      const duplicate = await Contact.findOne({ email: email.toLowerCase(), userId: req.user.id });
      if (duplicate) {
        return next(new BadRequestError('A contact with this email already exists.'));
      }
      contact.email = email.toLowerCase();
    }

    if (companyName) contact.companyName = companyName;
    if (contactPerson !== undefined) contact.contactPerson = contactPerson;
    if (website !== undefined) contact.website = website;
    if (country !== undefined) contact.country = country;
    if (category) contact.category = category;
    if (status) contact.status = status;

    await contact.save();
    scheduleClusterDumpSave();

    res.status(200).json({ success: true, contact });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete contact
 */
export const deleteContact = async (req, res, next) => {
  try {
    const { id } = req.params;
    const contact = await Contact.findOneAndDelete({ _id: id, userId: req.user.id });

    if (!contact) {
      return next(new NotFoundError('Contact not found.'));
    }

    await ActivityLog.create({
      userId: req.user.id,
      action: 'CONTACT_DELETED',
      details: `Deleted contact ${contact.companyName} (${contact.email})`
    });

    scheduleClusterDumpSave();
    // Send back the deleted contact so client can trigger 'Undo' easily
    res.status(200).json({ 
      success: true, 
      message: 'Contact deleted successfully.',
      deletedContact: contact
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Bulk Import Contacts from CSV/Excel
 */
export const importContacts = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new BadRequestError('No spreadsheet file uploaded.'));
    }

    const filePath = req.file.path;
    const workbook = xlsx.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const rawData = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });

    // Cleanup file
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    if (!rawData || rawData.length === 0) {
      return next(new BadRequestError('Uploaded spreadsheet is empty.'));
    }

    const emailExtractRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const emailStrictRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const recordsToInsert = [];
    let duplicatesSkipped = 0;
    let invalidEmailsSkipped = 0;

    // Load existing emails of this user to optimize deduplication checks
    const existingContacts = await Contact.find({ userId: req.user.id }).select('email status companyName');
    const existingMap = new Map();
    existingContacts.forEach(c => existingMap.set(c.email.toLowerCase(), c));

    let contactedDuplicates = [];

    for (const row of rawData) {
      const keys = Object.keys(row);
      const getVal = (regex) => {
        const foundKey = keys.find(k => regex.test(k.trim()));
        return foundKey ? String(row[foundKey]).trim() : '';
      };

      // 1. Extract email (via header or scanning row values)
      let email = getVal(/email|e-mail|mail|emailid|e-mailid|contact_email/i).toLowerCase();
      if (email && emailExtractRegex.test(email)) {
        const match = email.match(emailExtractRegex);
        email = match ? match[0].toLowerCase() : email;
      } else {
        email = '';
        // Fallback: search across all cell values in row
        for (const k of keys) {
          const cellVal = String(row[k]).trim();
          const match = cellVal.match(emailExtractRegex);
          if (match) {
            email = match[0].toLowerCase();
            break;
          }
        }
      }

      if (!email || !emailStrictRegex.test(email)) {
        invalidEmailsSkipped++;
        continue;
      }

      // 2. Extract company name (via flexible headers or fallbacks)
      let companyName = getVal(/company|firm|org|business|store|client|buyer|lead|shop|vendor|enterprise|studio|center/i);
      const contactPerson = getVal(/person|owner|manager|contact_name|representative|full.*name|first.*name|name/i);

      if (!companyName) {
        const nameVal = getVal(/name|title|header/i);
        if (nameVal && nameVal.toLowerCase() !== email) {
          companyName = nameVal;
        } else if (contactPerson) {
          companyName = contactPerson;
        } else {
          const domain = email.split('@')[1];
          if (domain) {
            const domainName = domain.split('.')[0];
            companyName = domainName.charAt(0).toUpperCase() + domainName.slice(1);
          } else {
            companyName = 'Lead Company';
          }
        }
      }

      let website = getVal(/website|site|url|domain|web/i);
      let country = getVal(/country|nation|location|region|state/i);
      let category = getVal(/category|type|industry|niche|segment/i) || 'General';
      let status = getVal(/status/i) || 'Active';

      if (existingMap.has(email)) {
        duplicatesSkipped++;
        const existing = existingMap.get(email);
        if (existing.status === 'Contacted') {
          contactedDuplicates.push({ companyName: companyName || existing.companyName, email });
        }
        continue;
      }

      recordsToInsert.push({
        companyName,
        contactPerson,
        email,
        website,
        country,
        category,
        status,
        userId: req.user.id
      });

      existingMap.set(email, { status });
    }

    let insertedCount = 0;
    if (recordsToInsert.length > 0) {
      const result = await Contact.insertMany(recordsToInsert);
      insertedCount = result.length;

      await ActivityLog.create({
        userId: req.user.id,
        action: 'CONTACTS_IMPORTED',
        details: `Imported ${insertedCount} contacts from file (${duplicatesSkipped} duplicates skipped, ${contactedDuplicates.length} already contacted)`
      });
      scheduleClusterDumpSave();
    }

    res.status(200).json({
      success: true,
      summary: {
        totalRows: rawData.length,
        imported: insertedCount,
        duplicatesSkipped,
        invalidEmailsSkipped,
        contactedCount: contactedDuplicates.length,
        contactedDuplicates
      }
    });
  } catch (error) {
    next(error);
  }
};
import ExcelJS from 'exceljs';

export const exportContacts = async (req, res, next) => {
  try {
    const contacts = await Contact.find({ userId: req.user.id });
    const contactIds = contacts.map(c => c._id);
    const trackings = await EmailTracking.find({ leadId: { $in: contactIds } });

    const trackingMap = {};
    trackings.forEach(t => {
      if (t.leadId) {
        const leadIdStr = t.leadId.toString();
        if (!trackingMap[leadIdStr] || t.opened) {
          trackingMap[leadIdStr] = t;
        }
      }
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Singing Bowl Outreach System';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Singing Bowl Leads', {
      views: [{ showGridLines: true }]
    });

    // 1. Title Banner Row (Row 1)
    worksheet.mergeCells('A1:O1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'Singing Bowl Leads & Email Open Tracking Directory';
    titleCell.font = {
      name: 'Calibri',
      size: 16,
      bold: true,
      color: { argb: 'FFFFFF' }
    };
    titleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '4C1D95' } // Deep Purple
    };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    worksheet.getRow(1).height = 42;

    // Row 2: Blank spacer row
    worksheet.getRow(2).height = 10;

    // 2. Table Headers (Row 3)
    const headers = [
      'Company Name', 
      'Contact Person', 
      'Email Address', 
      'Website', 
      'Country', 
      'Category', 
      'Status', 
      'Email Opened',
      'Open Count',
      'First Opened At',
      'Last Opened At',
      'Tracked Location',
      'Browser / Device',
      'Lead Score',
      'Lead Status',
      'Date Created'
    ];
    
    const headerRow = worksheet.getRow(3);
    headerRow.values = headers;
    headerRow.height = 28;

    headerRow.eachCell((cell) => {
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: 'FFFFFF' }
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '6D28D9' } // Vibrant Violet Header Fill
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        top: { style: 'medium', color: { argb: '4C1D95' } },
        bottom: { style: 'medium', color: { argb: '4C1D95' } },
        left: { style: 'thin', color: { argb: 'A78BFA' } },
        right: { style: 'thin', color: { argb: 'A78BFA' } }
      };
    });

    // 3. Populate Data Rows (Starting Row 4)
    contacts.forEach((c, index) => {
      const rowIndex = index + 4;
      const dataRow = worksheet.getRow(rowIndex);

      const statusVal = c.status || 'Active';
      const tr = trackingMap[c._id.toString()] || {};

      dataRow.values = [
        c.companyName || '—',
        c.contactPerson || 'Purchasing Manager',
        c.email || '—',
        c.website || '—',
        c.country || '—',
        c.category || 'General',
        statusVal,
        tr.opened ? 'Yes' : 'No',
        tr.openCount || 0,
        tr.firstOpenedAt ? new Date(tr.firstOpenedAt).toLocaleString() : '—',
        tr.lastOpenedAt ? new Date(tr.lastOpenedAt).toLocaleString() : '—',
        tr.city && tr.city !== 'Unknown' ? `${tr.city}, ${tr.country || c.country || ''}` : (tr.country || c.country || '—'),
        tr.browser && tr.browser !== 'Unknown' ? `${tr.browser} (${tr.operatingSystem || 'Desktop'})` : '—',
        c.leadScore || 0,
        c.leadStatus || 'Cold',
        c.createdAt ? new Date(c.createdAt).toISOString().split('T')[0] : '—'
      ];
      dataRow.height = 22;

      const isEven = index % 2 === 0;
      const rowBgColor = isEven ? 'FFFFFF' : 'F9FAFB'; // Soft Zebra Striping

      dataRow.eachCell((cell, colNumber) => {
        cell.font = { name: 'Calibri', size: 10, color: { argb: '1F2937' } };
        
        // Base fill & alignments
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: rowBgColor }
        };

        // Alignments: Country, Status, Date centered; text left-aligned
        if ([5, 7, 8].includes(colNumber)) {
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        }

        // Status Badge highlight colors
        if (colNumber === 7) {
          let statusFg = '10B981'; // Green (Active)
          let fontColor = 'FFFFFF';

          if (statusVal === 'Contacted') statusFg = '3B82F6'; // Blue
          else if (statusVal === 'Follow Up' || statusVal === 'Follow Up Sent') statusFg = 'F59E0B'; // Amber
          else if (statusVal === 'Lead') statusFg = '8B5CF6'; // Purple
          else if (statusVal === 'Failed') statusFg = 'EF4444'; // Red
          else if (statusVal === 'Unsubscribed') statusFg = '6B7280'; // Gray

          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: statusFg }
          };
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: fontColor } };
        }

        // Subtle Borders for data table
        cell.border = {
          top: { style: 'thin', color: { argb: 'E5E7EB' } },
          bottom: { style: 'thin', color: { argb: 'E5E7EB' } },
          left: { style: 'thin', color: { argb: 'F3F4F6' } },
          right: { style: 'thin', color: { argb: 'F3F4F6' } }
        };
      });
    });

    // 4. Configure Column Widths
    worksheet.columns = [
      { width: 34 }, // Company Name
      { width: 25 }, // Contact Person
      { width: 34 }, // Email Address
      { width: 36 }, // Website
      { width: 16 }, // Country
      { width: 24 }, // Category
      { width: 16 }, // Status
      { width: 16 }  // Date Created
    ];

    // Create unique filename
    const filename = `singing-bowl-leads-${Date.now()}.xlsx`;
    const tempFilePath = `uploads/${filename}`;

    if (!fs.existsSync('uploads/')) {
      fs.mkdirSync('uploads/', { recursive: true });
    }

    await workbook.xlsx.writeFile(tempFilePath);

    res.download(tempFilePath, 'Singing_Bowl_Leads_Contacts.xlsx', (err) => {
      if (err) console.error('Download export error:', err);
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Scrape Target Website for emails
 */
export const scrapeWebsite = async (req, res, next) => {
  try {
    const { url } = req.body;
    if (!url) {
      return next(new BadRequestError('Website URL is required.'));
    }

    const scrapeResult = await scrapeContactDetails(url);

    res.status(200).json({
      success: true,
      data: scrapeResult
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Keyword-based Lead Search
 */
export const searchKeywordContacts = async (req, res, next) => {
  try {
    const { keyword, country = 'USA' } = req.body;
    if (!keyword) {
      return next(new BadRequestError('Search keyword is required.'));
    }

    const campaignBatch = await executeCampaignBatch(
      req.user.id,
      keyword,
      country
    );

    res.status(200).json({
      success: true,
      data: {
        keyword,
        country,
        campaignStats: campaignBatch.campaignStats,
        campaignExhausted: campaignBatch.campaignExhausted,
        results: campaignBatch.results.map(c => ({
          companyId: c._id,
          companyName: c.companyName,
          contactPerson: 'Purchasing Manager',
          email: c.emails && c.emails.length > 0 ? c.emails[0] : '',
          emails: c.emails || [],
          phones: c.phones || [],
          website: c.website,
          domain: c.domain,
          country: c.country || country,
          category: c.category || keyword,
          buyerScore: c.buyerScore || 0,
          buyerScoreBreakdown: c.buyerScoreBreakdown || {},
          status: 'Active'
        }))
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Bulk Save Discovered Contacts to Database
 */
export const bulkSaveDiscoveredContacts = async (req, res, next) => {
  try {
    const { contacts } = req.body;
    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return next(new BadRequestError('No contacts provided to save.'));
    }

    const existingContacts = await Contact.find({ userId: req.user.id }).select('email status companyName');
    const existingMap = new Map();
    existingContacts.forEach(c => existingMap.set(c.email.toLowerCase(), c));

    const recordsToInsert = [];
    let duplicatesSkipped = 0;
    let contactedDuplicates = [];

    for (const item of contacts) {
      if (!item.companyName || !item.email) continue;
      const emailLower = item.email.toLowerCase();

      if (existingMap.has(emailLower)) {
        duplicatesSkipped++;
        const existing = existingMap.get(emailLower);
        if (existing.status === 'Contacted') {
          contactedDuplicates.push({
            companyName: item.companyName || existing.companyName,
            email: emailLower
          });
        }
        continue;
      }

      recordsToInsert.push({
        companyName: item.companyName,
        contactPerson: item.contactPerson || '',
        email: emailLower,
        website: item.website || '',
        country: item.country || '',
        category: item.category || 'General',
        status: item.status || 'Active',
        userId: req.user.id
      });

      existingMap.set(emailLower, { status: item.status || 'Active' });
    }

    let insertedCount = 0;
    if (recordsToInsert.length > 0) {
      const result = await Contact.insertMany(recordsToInsert);
      insertedCount = result.length;

      await ActivityLog.create({
        userId: req.user.id,
        action: 'DISCOVERY_SAVED',
        details: `Saved ${insertedCount} discovered leads to database (${duplicatesSkipped} duplicates skipped, ${contactedDuplicates.length} already contacted)`
      });
      scheduleClusterDumpSave();
    }

    res.status(200).json({
      success: true,
      message: contactedDuplicates.length > 0
        ? `Saved ${insertedCount} new contact(s). ${contactedDuplicates.length} contact(s) were skipped because they have ALREADY BEEN CONTACTED.`
        : `Saved ${insertedCount} new contacts to your database.`,
      summary: {
        saved: insertedCount,
        duplicatesSkipped,
        contactedCount: contactedDuplicates.length,
        contactedDuplicates
      }
    });
  } catch (error) {
    next(error);
  }
};

