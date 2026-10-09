import { getAccessToken } from "../contexts/AuthContext";
import { ServiceSchedule } from "../types";
import { addMinutes, parseISO } from "date-fns";

export const createCalendarEvent = async (schedule: ServiceSchedule) => {
  const token = await getAccessToken();
  if (!token) {
    throw new Error(
      "No Google access token found. You may need to sign in with Google again.",
    );
  }

  const startTime = parseISO(schedule.scheduledDate);
  const endTime = schedule.endDate
    ? parseISO(schedule.endDate)
    : addMinutes(startTime, 60);

  const event = {
    summary: `[OS] ${schedule.clientName} - ${schedule.device}`,
    description: `Defeito: ${schedule.defect}\nObs: ${schedule.observations || "N/A"}\nTelefone: ${schedule.clientPhone || "N/A"}`,
    start: { dateTime: startTime.toISOString() },
    end: { dateTime: endTime.toISOString() },
    colorId: schedule.status === "converted" ? "2" : "9",
  };

  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(event),
    },
  );

  const text = await res.text();
  if (!res.ok) {
    let msg = res.statusText;
    try {
      msg = JSON.parse(text).error?.message || msg;
    } catch {
      msg = text || msg;
    }
    throw new Error(`Google Calendar API Error (Status ${res.status}): ${msg}`);
  }

  try {
    const data = JSON.parse(text);
    return { ...data, eventId: data.id };
  } catch {
    return { raw: text };
  }
};
