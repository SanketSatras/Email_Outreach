import Template from '../models/Template.js';
import { BadRequestError, NotFoundError } from '../middleware/errorHandler.js';

/**
 * Get all templates of the user
 */
export const getTemplates = async (req, res, next) => {
  try {
    const templates = await Template.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, templates });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a template
 */
export const createTemplate = async (req, res, next) => {
  try {
    const { name, subject, body } = req.body;

    if (!name || !subject || !body) {
      return next(new BadRequestError('Name, Subject, and Body are required.'));
    }

    const template = await Template.create({
      name,
      subject,
      body,
      userId: req.user.id
    });

    res.status(201).json({ success: true, template });
  } catch (error) {
    next(error);
  }
};

/**
 * Update a template
 */
export const updateTemplate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, subject, body } = req.body;

    const template = await Template.findOne({ _id: id, userId: req.user.id });
    if (!template) {
      return next(new NotFoundError('Template not found.'));
    }

    if (name) template.name = name;
    if (subject) template.subject = subject;
    if (body) template.body = body;

    await template.save();

    res.status(200).json({ success: true, template });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a template
 */
export const deleteTemplate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const template = await Template.findOneAndDelete({ _id: id, userId: req.user.id });

    if (!template) {
      return next(new NotFoundError('Template not found.'));
    }

    res.status(200).json({ success: true, message: 'Template deleted.' });
  } catch (error) {
    next(error);
  }
};

/**
 * Duplicate a template
 */
export const duplicateTemplate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const sourceTemplate = await Template.findOne({ _id: id, userId: req.user.id });

    if (!sourceTemplate) {
      return next(new NotFoundError('Source template not found.'));
    }

    const duplicatedTemplate = await Template.create({
      name: `${sourceTemplate.name} (Copy)`,
      subject: sourceTemplate.subject,
      body: sourceTemplate.body,
      userId: req.user.id
    });

    res.status(201).json({ success: true, template: duplicatedTemplate });
  } catch (error) {
    next(error);
  }
};
