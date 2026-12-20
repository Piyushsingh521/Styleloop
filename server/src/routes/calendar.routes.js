import { Router } from 'express';
import { readDb, writeDb } from '../data/store.js';
import { buildProactiveReminders, inferOccasionFromTitle, parseIcsEvents } from '../services/calendar.service.js';

const router = Router();

router.get('/', (_req, res) => {
  const db = readDb();
  res.json({
    calendarEvents: db.calendarEvents,
    reminders: buildProactiveReminders(db.calendarEvents, db.wardrobe)
  });
});

router.post('/import', (req, res) => {
  const db = readDb();
  const { title, date, time, location, icsText } = req.body;

  if (icsText) {
    const imported = parseIcsEvents(icsText);
    db.calendarEvents.unshift(...imported);
    writeDb(db);
    return res.status(201).json({
      imported,
      calendarEvents: db.calendarEvents,
      reminders: buildProactiveReminders(db.calendarEvents, db.wardrobe)
    });
  }

  if (!title?.trim()) {
    return res.status(400).json({ error: 'Event title is required.' });
  }

  const { inferredOccasion, dressCode } = inferOccasionFromTitle(title);
  const newEvent = {
    id: `ev-${Date.now()}`,
    title: title.trim(),
    date: date || '2026-12-26',
    time: time || '7:00 PM',
    location: location || 'Calendar Event',
    inferredOccasion,
    dressCode,
    source: 'Manual / Calendar Sync'
  };

  db.calendarEvents.unshift(newEvent);
  writeDb(db);
  res.status(201).json({
    imported: [newEvent],
    calendarEvents: db.calendarEvents,
    reminders: buildProactiveReminders(db.calendarEvents, db.wardrobe)
  });
});

export default router;
