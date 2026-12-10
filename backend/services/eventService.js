const EventRepository = require('../repositories/eventRepository');
const SeatRepository = require('../repositories/seatRepository');
const ApiError = require('../utils/ApiError');

const eventRepository = new EventRepository();
const seatRepository = new SeatRepository();

const sortSeatsNaturally = (seats) => {
  const parseSeat = (seatNumber) => {
    const match = seatNumber.match(/^([A-Z]+)(\d+)$/);
    if (!match) return { row: seatNumber, num: 0 };
    return { row: match[1], num: parseInt(match[2], 10) };
  };

  return [...seats].sort((a, b) => {
    const seatA = parseSeat(a.seat_number);
    const seatB = parseSeat(b.seat_number);
    if (seatA.row !== seatB.row) return seatA.row.localeCompare(seatB.row);
    return seatA.num - seatB.num;
  });
};

const getRowLabel = (index) => {
  let label = '';
  let value = index + 1;
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
};

const makeSeatNumbers = (count, existing = new Set()) => {
  const seatNumbers = [];
  for (let index = 0; seatNumbers.length < count; index += 1) {
    const row = getRowLabel(Math.floor(index / 100));
    const seatNumber = `${row}${(index % 100) + 1}`;
    if (!existing.has(seatNumber)) seatNumbers.push(seatNumber);
  }
  return seatNumbers;
};

const getAvailability = (event, seatStats) => {
  const isFull = seatStats.booked >= event.total_seats;
  return {
    isFull,
    isActive:
      event.is_published !== false &&
      !event.is_deleted &&
      new Date(event.event_date) > new Date() &&
      !isFull,
  };
};

const synchronizeAvailability = async (event, seatStats) => {
  const availability = getAvailability(event, seatStats);
  if (
    event.is_full !== availability.isFull ||
    event.is_active !== availability.isActive
  ) {
    await eventRepository.updateAvailability(event._id, availability);
  }
  return availability;
};

class EventService {
  async syncAvailability(eventId) {
    const event = await eventRepository.findById(eventId);
    if (!event) throw new ApiError(404, 'Event not found');
    const seatStats = await seatRepository.getSeatStats(eventId);
    return synchronizeAvailability(event, seatStats);
  }

  /**
   * Get all events with seat availability
   * @param {Object} filters - Query filters
   * @param {Object} options - Query options
   * @returns {Promise<Array>}
   */
  async getAllEvents(filters = {}, options = {}) {
    const events = await eventRepository.findAll(
      { ...filters, is_active: true, event_date: { $gte: new Date() } },
      options
    );
    const eventsWithAvailability = await Promise.all(events.map(async (event) => {
      const seatStats = await seatRepository.getSeatStats(event._id);
      const availability = await synchronizeAvailability(event, seatStats);
      if (!availability.isActive) return null;
      return {
        id: event._id,
        name: event.name,
        venue: event.venue,
        date: event.event_date,
        totalSeats: event.total_seats,
        availableSeats: seatStats.available,
        bookedSeats: seatStats.booked,
        reservedSeats: seatStats.reserved,
        description: event.description || null,
        image: event.image || null,
        isFull: availability.isFull,
        isActive: availability.isActive,
      };
    }));
    return eventsWithAvailability.filter(Boolean);
  }

  /**
   * Get event by ID with detailed seat information
   * @param {String} eventId - Event ID
   * @returns {Promise<Object>}
   */
  async getEventById(eventId) {
    try {
      const event = await eventRepository.findById(eventId);
      if (!event) {
        throw new ApiError(404, 'Event not found');
      }
      if (event.is_published === false) {
        throw new ApiError(404, 'Event not found');
      }

      const seats = sortSeatsNaturally(await seatRepository.findByEventId(eventId));
      const seatStats = await seatRepository.getSeatStats(eventId);
      const availability = await synchronizeAvailability(event, seatStats);

      return {
        id: event._id,
        name: event.name,
        venue: event.venue,
        date: event.event_date,
        totalSeats: event.total_seats,
        availableSeats: seatStats.available,
        bookedSeats: seatStats.booked,
        reservedSeats: seatStats.reserved,
        image: event.image || null,
        description: event.description || null,
        isFull: availability.isFull,
        isActive: availability.isActive,
        seats: seats.map((seat) => ({
          id: seat._id,
          seatNumber: seat.seat_number,
          status: seat.status,
          row: seat.row,
          seatIndex: seat.seat_index,
          reservedBy: seat.reserved_by,
          reservationExpiry: seat.reservation_expiry,
        })),
      };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(500, 'Failed to fetch event');
    }
  }

  /**
   * Search events by text
   * @param {String} searchTerm - Search term
   * @returns {Promise<Array>}
   */
  async searchEvents(searchTerm) {
    if (!searchTerm || searchTerm.trim().length < 2) {
      throw new ApiError(400, 'Search term must be at least 2 characters');
    }

    try {
      const events = await eventRepository.search(searchTerm.trim());

      const eventsWithAvailability = await Promise.all(
        events.map(async (event) => {
          const seatStats = await seatRepository.getSeatStats(event._id);
          return {
            id: event._id,
            name: event.name,
            venue: event.venue,
            date: event.event_date,
            totalSeats: event.total_seats,
            availableSeats: seatStats.available,
            image: event.image || null,
          };
        })
      );

      return eventsWithAvailability;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(500, 'Failed to search events');
    }
  }

  async getAdminEvents() {
    const events = await eventRepository.findAdminEvents();
    return Promise.all(events.map(async (event) => {
      const seatStats = await seatRepository.getSeatStats(event._id);
      const availability = await synchronizeAvailability(event, seatStats);
      return {
        id: event._id,
        name: event.name,
        venue: event.venue,
        date: event.event_date,
        totalSeats: event.total_seats,
        availableSeats: seatStats.available,
        bookedSeats: seatStats.booked,
        reservedSeats: seatStats.reserved,
        description: event.description || null,
        isFull: availability.isFull,
        isActive: availability.isActive,
        isPublished: event.is_published !== false,
        isDeleted: event.is_deleted,
      };
    }));
  }

  async createEvent(eventData) {
    const event = await eventRepository.create({
      name: eventData.name,
      venue: eventData.venue,
      event_date: eventData.event_date,
      total_seats: eventData.total_seats,
      description: eventData.description,
      is_published: eventData.is_published !== false,
      is_active: false,
    });

    const seatNumbers = makeSeatNumbers(event.total_seats);
    try {
      await seatRepository.createMany(
        seatNumbers.map((seat_number) => ({
          event_id: event._id,
          seat_number,
          status: 'available',
        }))
      );
    } catch (error) {
      await seatRepository.deleteAvailableByEventAndSeatNumbers(event._id, seatNumbers);
      await eventRepository.softDelete(event._id);
      throw error;
    }

    const seatStats = await seatRepository.getSeatStats(event._id);
    const availability = await synchronizeAvailability(event.toObject(), seatStats);
    return {
      id: event._id,
      name: event.name,
      venue: event.venue,
      date: event.event_date,
      totalSeats: event.total_seats,
      availableSeats: seatStats.available,
      bookedSeats: seatStats.booked,
      reservedSeats: seatStats.reserved,
      description: event.description || null,
      isFull: availability.isFull,
      isActive: availability.isActive,
    };
  }

  async updateEvent(eventId, updates) {
    const event = await eventRepository.findById(eventId);
    if (!event) throw new ApiError(404, 'Event not found');

    const eventUpdates = { ...updates };
    const newCapacity = eventUpdates.total_seats;
    delete eventUpdates.total_seats;

    if (newCapacity !== undefined && newCapacity < event.total_seats) {
      throw new ApiError(400, 'Event capacity can only be increased');
    }

    if (newCapacity !== undefined && newCapacity > event.total_seats) {
      const existingSeats = await seatRepository.findByEventId(eventId);
      if (existingSeats.length > newCapacity) {
        throw new ApiError(409, 'Stored seats exceed the requested event capacity');
      }
      const existingNumbers = new Set(existingSeats.map((seat) => seat.seat_number));
      const additionalSeatNumbers = makeSeatNumbers(
        newCapacity - existingSeats.length,
        existingNumbers
      );
      await eventRepository.updateAvailability(eventId, {
        isActive: false,
        isFull: event.is_full || false,
      });
      try {
        eventUpdates.total_seats = newCapacity;
        await eventRepository.update(eventId, eventUpdates);
        await seatRepository.createMany(
          additionalSeatNumbers.map((seat_number) => ({
            event_id: eventId,
            seat_number,
            status: 'available',
          }))
        );
      } catch (error) {
        await seatRepository.deleteAvailableByEventAndSeatNumbers(eventId, additionalSeatNumbers);
        const remainingSeats = await seatRepository.findByEventId(eventId);
        const restoredCapacity = Math.max(event.total_seats, remainingSeats.length);
        await eventRepository.update(eventId, { total_seats: restoredCapacity });
        const restoredEvent = await eventRepository.findById(eventId);
        const restoredStats = await seatRepository.getSeatStats(eventId);
        await synchronizeAvailability(restoredEvent, restoredStats);
        throw error;
      }
    } else {
      await eventRepository.update(eventId, eventUpdates);
    }

    const updatedEvent = await eventRepository.findById(eventId);
    const seatStats = await seatRepository.getSeatStats(eventId);
    const availability = await synchronizeAvailability(updatedEvent, seatStats);
    return {
      id: updatedEvent._id,
      name: updatedEvent.name,
      venue: updatedEvent.venue,
      date: updatedEvent.event_date,
      totalSeats: updatedEvent.total_seats,
      availableSeats: seatStats.available,
      bookedSeats: seatStats.booked,
      reservedSeats: seatStats.reserved,
      description: updatedEvent.description || null,
      isFull: availability.isFull,
      isActive: availability.isActive,
    };
  }
}

module.exports = new EventService();
