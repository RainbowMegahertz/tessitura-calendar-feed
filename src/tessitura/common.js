import { readFile } from "node:fs/promises";

//Verify is this is needed 
//Retrieve config values 
export const config = JSON.parse(
    await readFile(new URL("../config/config.json", import.meta.url))
);

// Load configuration from environment variables
export let baseUrl = process.env.CRM_BASE_URL;
baseUrl = baseUrl.replace(/\/$/, ''); // Remove trailing slash if present
export const authToken = process.env.CRM_AUTH_TOKEN;
export const envName = process.env.ENV_NAME != undefined && process.env.ENV_NAME != '' ? process.env.ENV_NAME + ': ' : '';

// Common headers for Tessitura API requests
export let tessituraHeaders = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Authorization': `Basic ${authToken}`
};