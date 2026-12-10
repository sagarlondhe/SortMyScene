import { useCallback, useEffect, useState } from 'react';
import { eventsAPI } from '../services/api';
import { Alert, Badge } from '../components/common';

const emptyForm = {
  name: '',
  venue: '',
  event_date: '',
  total_seats: '',
  description: '',
  is_published: true,
};

const AdminEvents = () => {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [capacityValues, setCapacityValues] = useState({});

  const fetchEvents = useCallback(async () => {
    try {
      const { data } = await eventsAPI.getAdminAll();
      setEvents(data.data || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load events');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsSaving(true);
    try {
      await eventsAPI.create({
        ...form,
        event_date: new Date(form.event_date).toISOString(),
        total_seats: Number(form.total_seats),
      });
      setForm(emptyForm);
      setSuccess('Event published successfully.');
      await fetchEvents();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to publish event');
    } finally {
      setIsSaving(false);
    }
  };

  const updateEvent = async (event, updates) => {
    setError('');
    setSuccess('');
    try {
      await eventsAPI.update(event.id, updates);
      setSuccess(`Updated ${event.name}.`);
      await fetchEvents();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update event');
    }
  };

  return (
    <div className="page-wrapper">
      <div className="container">
        <div className="section">
          <h1 className="page-title mb-2">Event Administration</h1>
          <p className="subtitle text-gray-600 mb-8">Publish events and manage seat capacity.</p>

          {error && <Alert type="error" title="Error" message={error} className="mb-4" />}
          {success && <Alert type="success" title="Updated" message={success} className="mb-4" />}

          <form onSubmit={handleCreate} className="bg-white rounded-xl shadow-card p-6 mb-10 space-y-4">
            <h2 className="text-xl font-bold text-gray-900">Create Event</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="text-sm font-medium text-gray-700">
                Event name
                <input required minLength="3" maxLength="200" value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border-gray-300" />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Venue
                <input required minLength="3" maxLength="200" value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  className="mt-1 w-full rounded-lg border-gray-300" />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Date and time
                <input required type="datetime-local" value={form.event_date}
                  onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                  className="mt-1 w-full rounded-lg border-gray-300" />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Seat capacity
                <input required type="number" min="1" max="10000" value={form.total_seats}
                  onChange={(e) => setForm({ ...form, total_seats: e.target.value })}
                  className="mt-1 w-full rounded-lg border-gray-300" />
              </label>
            </div>
            <label className="block text-sm font-medium text-gray-700">
              Description
              <textarea maxLength="2000" rows="3" value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full rounded-lg border-gray-300" />
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                className="rounded border-gray-300 text-primary-600" />
              Publish immediately
            </label>
            <button disabled={isSaving}
              className="px-5 py-2.5 rounded-lg bg-primary-600 text-white font-semibold disabled:opacity-50">
              {isSaving ? 'Publishing…' : 'Create Event'}
            </button>
          </form>

          <h2 className="text-xl font-bold text-gray-900 mb-4">All Events</h2>
          {isLoading ? <p className="text-gray-500">Loading events…</p> : (
            <div className="grid gap-4">
              {events.map((event) => (
                <article key={event.id} className="bg-white rounded-xl shadow-card p-5">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-lg text-gray-900">{event.name}</h3>
                      <p className="text-sm text-gray-600">{event.venue} · {new Date(event.date).toLocaleString()}</p>
                    </div>
                    <div className="flex gap-2 items-start">
                      {event.isDeleted ? <Badge variant="warning">Archived</Badge> :
                        event.isFull ? <Badge variant="error">Seats Full</Badge> :
                          event.isActive ? <Badge variant="success">Published</Badge> :
                            <Badge variant="warning">Unpublished</Badge>}
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mt-3">{event.description || 'No description'}</p>
                  <p className="text-sm text-gray-700 mt-3">
                    Capacity: {event.totalSeats} · Booked: {event.bookedSeats} · Reserved: {event.reservedSeats} · Available: {event.availableSeats}
                  </p>
                  {!event.isDeleted && (
                    <div className="flex flex-wrap items-end gap-3 mt-4">
                      <label className="text-sm text-gray-700">
                        Increase capacity
                        <input type="number" min={event.totalSeats + 1} max="10000"
                          value={capacityValues[event.id] ?? event.totalSeats + 1}
                          onChange={(e) => setCapacityValues({ ...capacityValues, [event.id]: e.target.value })}
                          className="mt-1 block w-36 rounded-lg border-gray-300" />
                      </label>
                      <button onClick={() => updateEvent(event, {
                        total_seats: Number(capacityValues[event.id] ?? event.totalSeats + 1),
                      })}
                        className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-semibold hover:bg-gray-50">
                        Update Capacity
                      </button>
                      <button onClick={() => updateEvent(event, { is_published: !event.isPublished })}
                        className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-semibold hover:bg-gray-50">
                        {event.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                    </div>
                  )}
                </article>
              ))}
              {events.length === 0 && <p className="text-gray-500">No events have been created.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminEvents;
