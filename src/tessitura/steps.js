import { config, baseUrl, tessituraHeaders, envName } from './common.js';

// Function to fetch plan steps from Tessitura CRM
export async function getSteps(options) {

  // Validate that the workerId is provided
  if (!options.workerId) {
    throw new Error('workerConstituentId is required');
  }

  const params = new URLSearchParams();
  params.append('workerConstituentId', options.workerId);
  params.append('showAllSteps', 'false');
  params.append('includeCompletedSteps', options.includeCompleted ? 'true' : 'false');
  params.append('includeManagedUsers', options.includeManagedUsers ? 'true' : 'false');

  const response = await fetch(
    `${baseUrl}/Finance/Workers/Steps?${params.toString()}`,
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

  return data.map(e => {
    // Convert DueDateTime to a Date object and set the time to midnight for all-day events
    const dueDate = new Date(e.DueDateTime);
    dueDate.setHours(0, 0, 0, 0);

    const lastModifiedSource =
      e.UpdatedDateTime ||
      e.CreatedDateTime;

    let stepCategory = "constituent";

    if (e.Plan != null) {
      stepCategory = "plan";
    }

    if (e.Issue != null) {
      stepCategory = "issue";
    }

    let url = '';

    switch (stepCategory) {
      case 'constituent':
        url = `${baseUrl.replace('/tessitura/api', '/tessitura/#')}/crm/constituents/${e.Constituent.Id}/constituentsteps/${e.Id}/edit`;
        break;
      case 'plan':
        url = `${baseUrl.replace('/tessitura/api', '/tessitura/#')}/crm/constituents/${e.Plan.Constituent.Id}/plansteps/${e.Id}/edit`;
        break;
      case 'issue':
        url = `${baseUrl.replace('/tessitura/api', '/tessitura/#')}/crm/constituents/${e.Issue.Constituent.Id}/issuesteps/${e.Id}/edit`;
        break;
      default:
        url = '';
    }

    return {
      id: e.Id,
      title: envName + e.Description,
      start: dueDate,
      constituent: e.Constituent?.DisplayName ?? e.Plan?.Constituent?.DisplayName ?? e.Issue?.Constituent?.DisplayName ?? "Unknown", 
      lastModified: lastModifiedSource,
      step: e.Type.Description,
      notes: e.Notes,
      priority: e.Priority?.Id ?? 2, // Default to medium priority if not specified
      stepCategory: stepCategory,
      url: url
    };
  });
}