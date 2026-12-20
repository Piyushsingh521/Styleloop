export function inferOccasionFromTitle(title = '') {
  const lower = title.toLowerCase();
  if (lower.includes('wedding') || lower.includes('sangeet') || lower.includes('reception') || lower.includes('ceremony')) {
    return { inferredOccasion: 'Wedding', dressCode: 'Traditional / Festive' };
  }
  if (lower.includes('interview') || lower.includes('meeting') || lower.includes('presentation') || lower.includes('client')) {
    return { inferredOccasion: 'Interview', dressCode: 'Formal / Smart Tailored' };
  }
  if (lower.includes('party') || lower.includes('dinner') || lower.includes('rooftop') || lower.includes('farewell')) {
    return { inferredOccasion: 'Party', dressCode: 'Chic / Smart Casual' };
  }
  if (lower.includes('trip') || lower.includes('flight') || lower.includes('travel') || lower.includes('mountain')) {
    return { inferredOccasion: 'Travel', dressCode: 'Casual / Comfortable Layers' };
  }
  return { inferredOccasion: 'Smart Casual', dressCode: 'Smart Casual' };
}

export function parseIcsEvents(icsText) {
  const blocks = icsText.split('BEGIN:VEVENT').slice(1);
  return blocks.slice(0, 8).map((block, idx) => {
    const summary = block.match(/SUMMARY:(.*)/)?.[1]?.trim() || 'Upcoming Event';
    const location = block.match(/LOCATION:(.*)/)?.[1]?.trim() || 'Calendar Event';
    const dtstart = block.match(/DTSTART[^:]*:(\d{8})/)?.[1];
    const date = dtstart
      ? `${dtstart.slice(0, 4)}-${dtstart.slice(4, 6)}-${dtstart.slice(6, 8)}`
      : '2026-12-24';
    const { inferredOccasion, dressCode } = inferOccasionFromTitle(summary);

    return {
      id: `ev-${Date.now()}-${idx}`,
      title: summary,
      date,
      time: '6:00 PM',
      location,
      inferredOccasion,
      dressCode,
      source: 'Imported .ics Calendar'
    };
  });
}

export function buildProactiveReminders(events, wardrobe) {
  const hasTraditional = wardrobe.some((w) => w.category === 'Traditional');
  return events.map((ev) => {
    const isGap = ev.inferredOccasion === 'Wedding' && !hasTraditional;
    return {
      eventId: ev.id,
      title: ev.title,
      date: ev.date,
      inferredOccasion: ev.inferredOccasion,
      dressCode: ev.dressCode,
      alertType: isGap ? 'GAP_ALERT' : 'OUTFIT_REMINDER',
      message: isGap
        ? `Upcoming "${ev.title}" (${ev.date}): No traditional outfit in your closet—preview Purchase options with Clothsy AI.`
        : `Reminder for "${ev.title}" (${ev.date}): Your closet already covers ${ev.dressCode}.`
    };
  });
}
