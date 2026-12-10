const eventService = require('../services/eventService');

const getAllEvents = async (req, res) => {
  const events = await eventService.getAllEvents();
  res.status(200).json({ success: true, data: events });
};

const getEventById = async (req, res) => {
  const event = await eventService.getEventById(req.params.id);
  res.status(200).json({ success: true, data: event });
};

const getAdminEvents = async (req, res) => {
  const events = await eventService.getAdminEvents();
  res.status(200).json({ success: true, data: events });
};

const createEvent = async (req, res) => {
  const event = await eventService.createEvent(req.body);
  res.status(201).json({ success: true, data: event });
};

const updateEvent = async (req, res) => {
  const event = await eventService.updateEvent(req.params.id, req.body);
  res.status(200).json({ success: true, data: event });
};

module.exports = { getAllEvents, getEventById, getAdminEvents, createEvent, updateEvent };
