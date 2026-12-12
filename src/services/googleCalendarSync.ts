import { MasterPlanPillar } from '../types';

interface CalendarEventResponse {
  id?: string;
  htmlLink?: string;
  summary?: string;
}

function buildEventPayload(pillar: MasterPlanPillar, timeZone: string) {
  const targetDate = pillar.targetDate || pillar.updatedAt;
  const timeStr =
    pillar.reminderTime && /^\d{2}:\d{2}$/.test(pillar.reminderTime)
      ? pillar.reminderTime
      : '08:00';

  const startLocal = `${targetDate}T${timeStr}:00`;
  const [hh, mm] = timeStr.split(':').map(Number);
  const endHour = String((hh + 1) % 24).padStart(2, '0');
  const endMin = String(mm).padStart(2, '0');
  const endDate =
    hh === 23
      ? (() => {
          const d = new Date(`${targetDate}T00:00:00`);
          d.setDate(d.getDate() + 1);
          return d.toISOString().slice(0, 10);
        })()
      : targetDate;
  const endLocal = `${endDate}T${endHour}:${endMin}:00`;

  const warningNote = pillar.calendarNote?.trim();

  return {
    summary: `[Rencana Induk] ${pillar.titleId}${warningNote ? ` — ${warningNote}` : ''} / ${pillar.titleEn}`,
    description: [
      warningNote
        ? `Peringatan / Keterangan Hari (Event Warning): ${warningNote}`
        : null,
      `Visi / Vision: ${pillar.vision}`,
      `Tonggak / Milestones: ${pillar.milestones}`,
      `Komitmen Harian / Daily Commitment: ${pillar.commitmentRule}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
    start: {
      dateTime: startLocal,
      timeZone,
    },
    end: {
      dateTime: endLocal,
      timeZone,
    },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 60 },
        { method: 'popup', minutes: 15 },
      ],
    },
  };
}

export async function syncMasterPlanToGoogleCalendar(
  accessToken: string,
  pillars: MasterPlanPillar[],
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
): Promise<{
  updatedPillars: MasterPlanPillar[];
  syncedCount: number;
  syncedAt: string;
}> {
  const updatedPillars: MasterPlanPillar[] = [];
  let syncedCount = 0;

  for (const pillar of pillars) {
    if (!pillar.targetDate) {
      updatedPillars.push(pillar);
      continue;
    }

    const payload = buildEventPayload(pillar, timeZone);
    let eventId = pillar.calendarEventId || null;

    if (eventId) {
      const patchRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        }
      );

      if (patchRes.ok) {
        const body = (await patchRes.json()) as CalendarEventResponse;
        eventId = body.id || eventId;
        syncedCount++;
        updatedPillars.push({ ...pillar, calendarEventId: eventId });
        continue;
      }

      if (patchRes.status !== 404 && patchRes.status !== 410) {
        const errBody = await patchRes.text();
        let msg = `Google Calendar API Error (${patchRes.status})`;
        try {
          const parsed = JSON.parse(errBody);
          if (parsed?.error?.message) msg = parsed.error.message;
        } catch {
          // ignore
        }
        throw new Error(msg);
      }
      // If event was deleted in Google Calendar, fall through to create a fresh event
      eventId = null;
    }

    const createRes = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }
    );

    if (!createRes.ok) {
      const errBody = await createRes.text();
      let msg = `Google Calendar API Error (${createRes.status})`;
      try {
        const parsed = JSON.parse(errBody);
        if (parsed?.error?.message) msg = parsed.error.message;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }

    const created = (await createRes.json()) as CalendarEventResponse;
    syncedCount++;
    updatedPillars.push({
      ...pillar,
      calendarEventId: created.id || null,
    });
  }

  return {
    updatedPillars,
    syncedCount,
    syncedAt: new Date().toISOString(),
  };
}
