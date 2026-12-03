import { config, baseUrl, tessituraHeaders, envName } from './common.js';

// Function to fetch detailed performance information from Tessitura CRM for a given performance ID
async function getPerformanceDetails(performanceId) {
  const detailResponse = await fetch(`${baseUrl}/TXN/Performances/${performanceId}`, {
    method: 'GET',
    headers: tessituraHeaders
  });

  if (!detailResponse.ok) {
    const detailText = await detailResponse.text();
    throw new Error(`Tessitura API error (${detailResponse.status}): ${detailText}`);
  }

  return await detailResponse.json();
}

// Function to fetch performances from Tessitura CRM
export async function getPerformances(options) {
  // Calculate the start and end dates for the Performance search based on the provided options
  const daysBack = options.daysBack;
  const daysForward = options.daysForward;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - daysBack);

  const endDate = new Date();
  endDate.setDate(endDate.getDate() + daysForward);

  const requestBody = {
    PerformanceStartDate: startDate.toISOString(),
    PerformanceEndDate: endDate.toISOString()
  };
  
  // If there are performance type filters, add them to the request body
  if(options.performanceTypeIds != "") {
    requestBody.performanceTypeIds = options.performanceTypeIds;
  }

  // If there are keyword filters, add them to the request body
  if(options.keywordIds != "") {
    requestBody.keywordIds = options.keywordIds;
    requestBody.KeywordAndOr = "Or";
  }

  // Make the POST request to the Tessitura API
  const searchResponse = await fetch(`${baseUrl}/TXN/Performances/Search`, {
    method: 'POST',
    headers: tessituraHeaders,
    body: JSON.stringify(requestBody)
  });

  // Handle non-200 responses
  if (!searchResponse.ok) {
    const text = await searchResponse.text();
    throw new Error(
      `Tessitura API error (${searchResponse.status}): ${text}`
    );
  }

  const data = await searchResponse.json();

  return data.map(e => {
    // Fetch detailed performance information for each performance
    const perfDetails = getPerformanceDetails(e.PerformanceId);
    
    let startDateTime = new Date(e.PerformanceDate);

    // Calculate the end date and time based on the performance duration or default duration
    const parsedDuration = Number(e.Duration);
    const durationMinutes =
      Number.isFinite(parsedDuration) && parsedDuration > 0
        ? parsedDuration
        : options.defaultDuration;
    
    let endDateTime = new Date(startDateTime.getTime() + durationMinutes * 60000);

    let allDay = false;

    // If the performance type is in the allDayPerformanceTypes list, set the start time to midnight and the end time to the next day
    if (config.tessitura.allDayPerformanceTypes.includes(e.PerformanceType.Id.toString())) {
      startDateTime.setHours(0, 0, 0, 0);
      endDateTime = new Date(startDateTime);
      endDateTime.setDate(endDateTime.getDate() + 1); // Make end date the day after performance date for all-day events
      allDay = true;
    }

    return {
        id: e.PerformanceId,
        title: envName + e.PerformanceDescription,
        start: startDateTime,
        end: endDateTime,
        allDay: allDay,
        lastModified: perfDetails.UpdatedDateTime || perfDetails.CreatedDateTime,
        notes: '', //todo: populate notes
        url: `${baseUrl.replace('/tessitura/api', '/tessitura/#')}/ticketing/products/house-view/${e.PerformanceId}/details`
        }
    });
}