import ical from 'ical-generator';
import { readFile } from "node:fs/promises";

//Retrieve config values 
const config = JSON.parse(
  await readFile(new URL("../config/config.json", import.meta.url))
);

function truncate(text, maxLength = 4000) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

export function startCalendar() {
  // Set the company name and calendar name, and start the calendar
  let companyName = config.calendar.companyName ?? 'DefaultCompanyName'; 
  let calendarName = config.calendar.name ?? 'Tessitura Events Calendar';

  // Create a new iCal calendar with required calendar properties
  let calendar = ical({
    name: calendarName,
    prodId: { company: companyName, product: 'TessituraCalendarFeed' }
  });

  return calendar;
}

// Function to add iCal events to calendar from Tessitura events
export function buildCalendar(calendar, events, type, options) {
  const daysBack = options.daysBack;
  const daysForward = options.daysForward;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - daysBack);

  const endDate = new Date();
  endDate.setDate(endDate.getDate() + daysForward);
  
  // Add each event supplied from Tessitura to the calendar
  if(type === "perf") {
    events.forEach(event => {
      if (event.start < startDate || event.start > endDate) {
        return; // Skip events outside the specified date range
      }

      calendar.createEvent({
        id: `${type}-${event.id}@${config.calendar.domain}`,
        summary: event.title,
        start: new Date(event.start),
        end: new Date(event.end),
        allDay: event.allDay,
        lastModified: event.lastModified,
        description: event.url ? `More info: ${event.url}` : '',
        url: event.url,
        busystatus: event.allDay ? 'FREE' : 'BUSY',
        priority: 5
      });
    });
  } else if (type === "step") {
    events.forEach(event => {
      if (event.start < startDate || event.start > endDate) {
        return; // Skip events outside the specified date range
      }

      const end = new Date(event.start);
      end.setDate(end.getDate() + 1); // Make end date the day after due date for all-day event
      
      const descriptionParts = [];
      if (event.step) {
        descriptionParts.push(event.step);
      }
      if (event.constituent) {
        descriptionParts.push(event.constituent);
      }
      if (event.notes) {
        descriptionParts.push(event.notes);
      }
      if (event.url) {
        descriptionParts.push(event.url);
      }
      const notes = truncate(descriptionParts.join('\n\n'));

      // Map Tessitura priority to iCal priority (1-9 scale)
      const priorities = {
        1: 1, // High priority
        2: 5, // Medium priority
        3: 9 // Low priority
      };

      const priority = priorities[event.priority] ?? 5; // Default to medium if not specified

      calendar.createEvent({
        id: `${type}-${event.id}@${config.calendar.domain}`,
        summary: `${event.title} (${event.constituent})`,
        start: new Date(event.start),
        end: end,
        allDay: true,
        lastModified: event.lastModified,
        description: notes,
        url: event.url,
        busystatus: 'FREE',
        priority: priority
      });
    });
  }
  else if (type === "resource") {
    events.forEach(event => {
      if (event.start < startDate || event.start > endDate) {
        return; // Skip events outside the specified date range
      }

      const descriptionParts = [];
      // Include the resource description and resource type description. If present, include the booking description, booking notes, booking constituent, and booking URL. Prepend each with a label for clarity.
      if (event.resourceDescription) {
        descriptionParts.push(`Resource Description: ${event.resourceDescription}`);
      }
      if (event.resourceTypeDescription) {
        descriptionParts.push(`Resource Type Description: ${event.resourceTypeDescription}`);
      }
      if (event.bookingDescription) {
        descriptionParts.push(`Booking Description: ${event.bookingDescription}`);
      }
      if (event.bookingNotes) {
        descriptionParts.push(`Booking Notes: ${event.bookingNotes}`);
      }
      if (event.bookingConstituent) {
        descriptionParts.push(`Booking Constituent: ${event.bookingConstituent}`);
      }
      if (event.bookingUrl) {
        descriptionParts.push(`Booking URL: ${event.bookingUrl}`);
      }
      const notes = truncate(descriptionParts.join('\n\n'));

      let title = '';
      title += options.showDescription ? event.resourceDescription + ' - ' : '';
      title += event.scheduleDescription;

      //console.log(`calendar.js Start: ${event.start}, End: ${event.end}, ID: ${event.resourceScheduleId}, Title: ${title}, Notes: ${notes}`);

      const calendarEvent = calendar.createEvent({
        id: `${type}-${event.resourceScheduleId}@${config.calendar.domain}`,
        summary: title,
        start: new Date(event.start),
        end: new Date(event.end),
        allDay: event.allDay,
        lastModified: event.lastModified,
        description: notes,
        busystatus: event.scheduleType === 'Available' ? 'FREE' : 'BUSY',
      });

      // Map recurranceDayOfWeek values of Y to days of week 
      const weekdays = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
      const byDay = weekdays.filter((_, index) =>
        event.recurranceDayOfWeek[index] === 'Y'
      );

      //Review. Add more recurrance patterns 
      // Weekly 
      if (event.recurrancePattern == 2) {
        calendarEvent.repeating({
          wkst: 'SU', // Start the week on Sunday, default is Monday
          freq: 'WEEKLY',
          interval: event.recurranceInterval,
          until: new Date(event.recurranceEndDate),
          byDay: byDay.length > 0 ? byDay : undefined
        });
      }

      //Monthly
      if (event.recurrancePattern == 3) {
        calendarEvent.repeating({
          wkst: 'SU', // Start the week on Sunday, default is Monday
          freq: 'MONTHLY',
          interval: event.recurranceInterval,
          until: new Date(event.recurranceEndDate),
          byMonthDay: event.recurranceOrdinal
        });
      }

      //Monthly by day of week
      if (event.recurrancePattern == 4) {
        calendarEvent.repeating({
          wkst: 'SU', // Start the week on Sunday, default is Monday
          freq: 'MONTHLY',
          interval: event.recurranceInterval,
          until: new Date(event.recurranceEndDate),
          byDay: byDay[0], // Assuming only one day of the week is selected for monthly by day of week
          bySetPos: event.recurranceOrdinal
        });
      } 
    });
  }
  else {
    throw new Error(`Unsupported event type: ${type}`);
  }

  //Output the calendar
  return calendar;
}