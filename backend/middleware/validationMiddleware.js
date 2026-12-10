const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

const seatPattern = /^[A-Z]{1,2}\d{1,3}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const usernamePattern = /^[a-zA-Z0-9_]{3,30}$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

const validate = (validator) => (req, res, next) => {
  try {
    validator(req);
    next();
  } catch (error) {
    next(error);
  }
};

const assertObjectId = (value, label) => {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
};

const validateEventId = validate((req) => {
  assertObjectId(req.params.id, 'event ID');
});

const validateBookingId = validate((req) => {
  assertObjectId(req.params.id, 'booking ID');
});

const validateRegister = validate((req) => {
  const { username, email, password } = req.body || {};

  if (!username || !email || !password) {
    throw new ApiError(400, 'Username, email, and password are required');
  }

  if (!usernamePattern.test(username)) {
    throw new ApiError(400, 'Username must be 3-30 characters and contain only letters, numbers, and underscores');
  }

  if (!emailPattern.test(email)) {
    throw new ApiError(400, 'Invalid email format');
  }

  if (password.length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters');
  }

  if (!passwordPattern.test(password)) {
    throw new ApiError(400, 'Password must contain uppercase, lowercase, number, and special character');
  }
});

const validateLogin = validate((req) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required');
  }
});

const validateReservation = validate((req) => {
  const { eventId, seatNumbers } = req.body || {};

  assertObjectId(eventId, 'event ID');

  if (!Array.isArray(seatNumbers) || seatNumbers.length === 0) {
    throw new ApiError(400, 'Seat numbers array is required');
  }

  if (seatNumbers.length > 20) {
    throw new ApiError(400, 'Cannot reserve more than 20 seats at once');
  }

  const invalidSeats = seatNumbers.filter(
    (seat) => typeof seat !== 'string' || !seatPattern.test(seat.trim().toUpperCase())
  );

  if (invalidSeats.length > 0) {
    throw new ApiError(400, `Invalid seat numbers: ${invalidSeats.join(', ')}`);
  }
});

const validateBooking = validate((req) => {
  const { reservationId } = req.body || {};
  assertObjectId(reservationId, 'reservation ID');
});

const validateEvent = (req, isUpdate = false) => {
  const body = req.body || {};
  const allowedFields = ['name', 'venue', 'event_date', 'total_seats', 'description', 'is_published'];
  const unknownFields = Object.keys(body).filter((field) => !allowedFields.includes(field));
  if (unknownFields.length > 0) {
    throw new ApiError(400, `Unsupported event fields: ${unknownFields.join(', ')}`);
  }

  if (!isUpdate || body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 3 || body.name.trim().length > 200) {
      throw new ApiError(400, 'Event name must be between 3 and 200 characters');
    }
  }
  if (!isUpdate || body.venue !== undefined) {
    if (typeof body.venue !== 'string' || body.venue.trim().length < 3 || body.venue.trim().length > 200) {
      throw new ApiError(400, 'Venue must be between 3 and 200 characters');
    }
  }
  if (!isUpdate || body.event_date !== undefined) {
    const eventDate = new Date(body.event_date);
    if (!body.event_date || Number.isNaN(eventDate.getTime()) || eventDate <= new Date()) {
      throw new ApiError(400, 'Event date must be a valid future date');
    }
  }
  if (!isUpdate || body.total_seats !== undefined) {
    if (!Number.isInteger(body.total_seats) || body.total_seats < 1 || body.total_seats > 10000) {
      throw new ApiError(400, 'Total seats must be an integer between 1 and 10000');
    }
  }
  if (body.description !== undefined &&
      (typeof body.description !== 'string' || body.description.length > 2000)) {
    throw new ApiError(400, 'Description cannot exceed 2000 characters');
  }
  if (body.is_published !== undefined && typeof body.is_published !== 'boolean') {
    throw new ApiError(400, 'Published status must be a boolean');
  }
  if (isUpdate && Object.keys(body).length === 0) {
    throw new ApiError(400, 'At least one event field is required');
  }
};

const validateCreateEvent = validate((req) => validateEvent(req));
const validateUpdateEvent = validate((req) => validateEvent(req, true));

module.exports = {
  validateEventId,
  validateBookingId,
  validateRegister,
  validateLogin,
  validateReservation,
  validateBooking,
  validateCreateEvent,
  validateUpdateEvent,
};
