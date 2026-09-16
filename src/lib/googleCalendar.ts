import { getAccessToken } from "../contexts/AuthContext";
import { ServiceSchedule } from "../types";
import { addMinutes, parseISO } from "date-fns";

export const createCalendarEvent = async (schedule: ServiceSchedule) => {
  const token = await getAccessToken();
  if (!token) {
    throw new Error("No Google access token found. You may need to sign in with Google again.");
  }

  // Diagnostics: Token prefix and current timestamp
  console.log("[Google Calendar Sync] Current Timestamp:", new Date().toISOString());
  console.log("[Google Calendar Sync] Token Prefix (10 chars):", token.substring(0, 10));
  console.log("[Google Calendar Sync] Token Total Length:", token.length);

  const startTime = parseISO(schedule.scheduledDate);
  // Default to 1 hour event if end date is not specified
  const endTime = schedule.endDate ? parseISO(schedule.endDate) : addMinutes(startTime, 60);

  const event = {
    summary: `[OS] ${schedule.clientName} - ${schedule.device}`,
    description: `Defeito: ${schedule.defect}\nObs: ${schedule.observations || "N/A"}\nTelefone: ${schedule.clientPhone || "N/A"}`,
    start: {
      dateTime: startTime.toISOString(),
    },
    end: {
      dateTime: endTime.toISOString(),
    },
    // Optional adding color (e.g. blue for schedule, green for converted)
    colorId: schedule.status === 'converted' ? '2' : '9',
  };

  console.log("[Google Calendar Sync] Payload:", JSON.stringify(event, null, 2));

  let res;
  try {
    res = await fetch('/api/calendar/sync', {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: schedule.id,
        title: `[OS] ${schedule.clientName} - ${schedule.device}`,
        description: `Defeito: ${schedule.defect}\nObs: ${schedule.observations || "N/A"}\nTelefone: ${schedule.clientPhone || "N/A"}`,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      }),
    });
  } catch (fetchErr: any) {
    console.error("[Google Calendar Sync] Fetch Network Error:", fetchErr);
    throw fetchErr;
  }

  console.log("[Google Calendar Sync] HTTP Status:", res.status);
  console.log("[Google Calendar Sync] HTTP Status Text:", res.statusText);

  let responseBodyText = "";
  try {
    responseBodyText = await res.text();
    console.log("[Google Calendar Sync] Raw Response Body:", responseBodyText);
  } catch (textErr: any) {
    console.error("[Google Calendar Sync] Error reading response body text:", textErr);
  }

  if (!res.ok) {
    let errorMsg = res.statusText;
    try {
      const errorData = JSON.parse(responseBodyText);
      errorMsg = errorData.error?.message || errorMsg;
    } catch (parseErr) {
      errorMsg = responseBodyText || errorMsg;
    }
    throw new Error(`Google Calendar API Error (Status ${res.status}): ${errorMsg}`);
  }

  try {
    return JSON.parse(responseBodyText);
  } catch (parseSuccErr) {
    return { raw: responseBodyText };
  }
};
