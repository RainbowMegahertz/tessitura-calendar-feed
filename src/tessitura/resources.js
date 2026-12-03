import { config, baseUrl, tessituraHeaders, envName } from './common.js';

//Double check these with API
async function getResourceDetails(resourceIds, constituentIds) {
    const detailResponse = await fetch(`${baseUrl}/EventsManagement/Resources?resourceIds=${resourceIds}&constituentIds=${constituentIds}`, {
        method: 'GET',
        headers: tessituraHeaders
    });
    
    if (!detailResponse.ok) {
        const detailText = await detailResponse.text();
        throw new Error(`Tessitura API error (${detailResponse.status}): ${detailText}`);
    }
    
    return await detailResponse.json();
}

export async function getResources(options) {
    // Validate that at least one of resourceIds or constituentIds is provided
    if (!options.resourceIds && !options.constituentIds) {
        throw new Error('At least one of resourceIds or constituentIds is required');
    }
    
    const params = new URLSearchParams();
    
    if (options.resourceIds) {
        params.append('resourceIds', options.resourceIds);
    }
    
    if (options.constituentIds) {
        params.append('constituentIds', options.constituentIds);
    }
    
    const resourceDetails = await getResourceDetails(options.resourceIds, options.constituentIds);
    
    // Calculate the start and end dates for the Resources search based on the provided options
    const daysBack = options.daysBack;
    const daysForward = options.daysForward;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);
    
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + daysForward);
    
    params.append('StartDateTime', startDate.toISOString());
    params.append('EndDateTime', endDate.toISOString());
    
    const response = await fetch(
        `${baseUrl}/EventsManagement/ResourceSchedules?${params.toString()}`,
        {
            method: 'GET',
            headers: tessituraHeaders
        }
    );
    
    if (!response.ok) {
        const text = await response.text();
        throw new Error(`Tessitura API error (${response.status}): ${text}`);
    }
    
    let data = await response.json();
    
    return data.map(occurrence => {
        //If start time is 00:00:00 and end time is 23:59:59, treat as all-day event
        const startTime = new Date(occurrence.StartDateTime);
        const endTime = new Date(occurrence.EndDateTime);
        const isAllDayEvent = startTime.getHours() === 0 && startTime.getMinutes() === 0 && startTime.getSeconds() === 0 &&
        endTime.getHours() === 23 && endTime.getMinutes() === 59 && endTime.getSeconds() === 59;
        
        //If it's an all-day event, set the end date to the next day to ensure it displays correctly in calendar applications
        if (isAllDayEvent) {
            endTime.setDate(endTime.getDate() + 1);
        }
        
        //console.log(`tessiura.js Start: ${occurrence.StartDateTime}, End: ${occurrence.EndDateTime}, ID: ${occurrence.Id}, Resource: ${occurrence.Description}, Booking: ${bookingDescription}, Notes: ${bookingNotes}, Constituent: ${bookingConstituent}`);
        return {
            resourceScheduleId: occurrence.Id,
            scheduleDescription: envName + occurrence.Description,
            scheduleType: occurrence.Type?.Description,
            
            resourceDescription: resourceDetails?.Description || "Unknown", //Double check these with API 
            resourceTypeDescription: resourceDetails?.Type?.Description || "Unknown",
            
            start: new Date(occurrence.StartDateTime),
            end: new Date(occurrence.EndDateTime),
            allDay: isAllDayEvent,
            
            recurrancePattern: occurrence.RecurrencePattern || 1,
            recurranceEndDate: occurrence.RecurrenceEndDate,
            recurranceInterval: occurrence.RecurrenceInterval,
            recurranceOrdinal: occurrence.RecurrenceOrdinal,
            recurranceDayOfWeek: occurrence.RecurrenceDayOfWeek || "",
            
            lastModified: occurrence.UpdatedDateTime || occurrence.CreatedDateTime
        };
    });
}