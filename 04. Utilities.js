/**
 * 04. Utilities
 * Helpers for Sheets, Logging, Data access, and Drive Labels.
 */

/**
 * Helper to fetch the document name safely.
 * 1. Tries as Script Admin (DriveApp).
 * 2. If restricted, falls back to impersonating the requestor (via OAuth/FileAccess).
 */
function getDocName(fileId, userEmail) {
  try {
    // 1. Try direct access (Fastest, works if Admin has access)
    return DriveApp.getFileById(fileId).getName();
  } catch (e) {
    // 2. Fallback: Use Service Account to impersonate the Requestor
    // This handles cases where the file is private to the requestor
    if (userEmail) {
      console.log(`Direct access failed. Trying impersonation of ${userEmail} for file ${fileId}`);
      const name = getFileNameAsUser(fileId, userEmail);
      if (name) return name;
    }
    
    console.warn(`Could not fetch name for file ${fileId}: ${e.message}`);
    return "Unknown Document (Access Restricted)";
  }
}

/**
 * Helper to fetch the list of departments for the dropdown
 * Reads from PARAMETER_SHEET_NAME, Column E
 */
function getDepartmentList() {
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  const sheet = ss.getSheetByName(PARAMETER_SHEET_NAME);
  if (!sheet) return [];
  
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  // Get values from Column E (index 4 + 1 = 5) starting row 2
  const values = sheet.getRange(2, COL_PARAM_DEPT + 1, lastRow - 1, 1).getValues();
  
  // Filter empty strings and return flat array
  return values.map(r => r[0]).filter(String);
}

/**
 * Helper to fetch the map of Departments to Reviewers
 * Returns object: { "Marketing": "bob@example.com", "IT": "alice@example.com" }
 */
function getDepartmentReviewerMap() {
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  const sheet = ss.getSheetByName(PARAMETER_SHEET_NAME);
  if (!sheet) return {};
  
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return {};

  // Get columns E and F
  const values = sheet.getRange(2, COL_PARAM_DEPT + 1, lastRow - 1, 2).getValues();
  const map = {};
  
  values.forEach(row => {
    const dept = String(row[0]).trim();
    const email = String(row[1]).trim();
    if (dept && email) {
      map[dept] = email;
    }
  });
  
  return map;
}

/**
 * Encapsulating function that first adds the scriptUser/Admin as editor
 * Sets the DCL
 * Removes the editor 
 */
function updateDataLabel(fileId, labelChoiceName, userEmail) 
{
    // step 1 : add admin to file to give sufficient rights 
    console.log('trying to add '+SCRIPT_USER+' to file ID '+fileId+ ' as user '+userEmail);
    addEditorToFile(SCRIPT_USER, fileId, userEmail) 
    // step 2 : update the label
    console.log('trying to add change label to file ID '+fileId);
    updateDCL(fileId, labelChoiceName, userEmail) 
    // step 3 : remove the admin as editor from the file 
    console.log('trying to remove '+SCRIPT_USER+' from file ID '+fileId+ ' as user '+userEmail);
    removeEditorFromFile(SCRIPT_USER, fileId, userEmail) 
}

function updateDCL(fileId, labelChoiceName, userEmail) {
  try {
    const choiceId = LABEL_VALUE_MAP[labelChoiceName];
    if (!choiceId) {
      console.error(`Error: "${labelChoiceName}" is not defined in LABEL_VALUE_MAP.`);
      return;
    }
    console.log(`Applying Label Choice: "${labelChoiceName}" (ID: ${choiceId})`);

    const resource = {
      "labelModifications": [
        {
          "labelId": DATA_CLASSIFICATION_LABEL_ID, 
          "fieldModifications": [
            {
              "fieldId": CLASSIFICATION_FIELD_ID,   
              "setSelectionValues": [choiceId]      
            }
          ]
        }
      ]
    };

    const result = Drive.Files.modifyLabels(resource, fileId);
    console.log(`Success! Classification "${labelChoiceName}" applied to file ${fileId}.`);
  } catch (error) {
    console.error("Error updating label:", error.toString());
    if (error.details) {
      console.error("Details:", JSON.stringify(error.details, null, 2));
    }
  }
}

function extractFileIdFromUrl(url) {
  if (!url) return null;
  const match = url.match(/[-\w]{25,}/);
  return match ? match[0] : null;
}

function setupSheetStructure() {
  if (MASTER_SHEET_ID === 'YOUR_SPREADSHEET_ID_HERE') {
    SpreadsheetApp.getUi().alert('Please update MASTER_SHEET_ID in "00. Parameters & Menu" first.');
    return;
  }
  
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  
  // 1. Requests Sheet
  let reqSheet = ss.getSheetByName(REQUEST_SHEET_NAME);
  if (!reqSheet) {
    reqSheet = ss.insertSheet(REQUEST_SHEET_NAME);
    // UPDATED HEADER: Added 'Document Name' at end (Column M)
    reqSheet.appendRow(['ID', 'Timestamp', 'Old Label', 'New Label', 'User', 'File ID', 'Flow Type', 'Status', 'Reason', 'Reviewer Reason', 'Requestor Department', 'Reviewer Email', 'Document Name']);
    reqSheet.setFrozenRows(1);
  } else {
    // Migration check
    const headers = reqSheet.getRange(1, 1, 1, reqSheet.getLastColumn()).getValues()[0];
    if (headers.length < 13) {
       reqSheet.getRange(1, 13).setValue('Document Name'); // M
    }
  }

  // 2. Parameters Sheet
  let paramSheet = ss.getSheetByName(PARAMETER_SHEET_NAME);
  if (!paramSheet) {
    paramSheet = ss.insertSheet(PARAMETER_SHEET_NAME);
  }
  
  // POPULATE PARAMETERS IF EMPTY
  if (paramSheet.getLastRow() <= 1) {
    if (paramSheet.getLastRow() === 0) {
       paramSheet.appendRow(['', '', '', '', 'Department List', 'Reviewer Email']); 
    } else {
       paramSheet.getRange(1, 5).setValue('Department List');
       paramSheet.getRange(1, 6).setValue('Reviewer Email');
    }
    paramSheet.getRange(2, 5).setValue('Marketing');
    paramSheet.getRange(2, 6).setValue(REVIEWER_EMAIL);
    paramSheet.setFrozenRows(1);
  }

  // 3. Log Sheet
  let logSheet = ss.getSheetByName(LOG_SHEET_NAME);
  if (!logSheet) {
    logSheet = ss.insertSheet(LOG_SHEET_NAME);
    logSheet.appendRow(['Timestamp', 'Context', 'Message']);
    logSheet.setFrozenRows(1);
  }

  // 4. Data Sheet
  let dataSheet = ss.getSheetByName(DATA_SHEET_NAME);
  if (!dataSheet) {
    dataSheet = ss.insertSheet(DATA_SHEET_NAME);
    dataSheet.appendRow(['UserEmail', 'CurrentLabel', 'LastUpdated', 'Notes']);
    dataSheet.setFrozenRows(1);
  }
}

function logRequestToSheet(data) {
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  const sheet = ss.getSheetByName(REQUEST_SHEET_NAME);
  const uniqueId = Utilities.getUuid();
  const timestamp = new Date();
  
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000); 
    sheet.appendRow([
      uniqueId, 
      timestamp, 
      data.oldLabel, 
      data.newLabel, 
      data.user, 
      data.fileId, 
      data.flow, 
      data.status, 
      data.reason, 
      '',
      data.department,    // Column K
      data.reviewerEmail, // Column L
      data.docName        // Column M
    ]);
  } catch (e) {
    logError('logRequestToSheet Lock Failed', e);
    throw new Error("Server busy, please try again.");
  } finally {
    lock.releaseLock();
  }
  return uniqueId;
}

function updateRequestStatus(id, newStatus, reviewerReason) {
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  const sheet = ss.getSheetByName(REQUEST_SHEET_NAME);
  const finder = sheet.createTextFinder(id).matchEntireCell(true);
  const cell = finder.findNext();
  
  if (cell) {
    const row = cell.getRow();
    sheet.getRange(row, COL_STATUS + 1).setValue(newStatus); 
    if(reviewerReason) {
      sheet.getRange(row, COL_REV_REASON + 1).setValue(reviewerReason);
    }
  } else {
    logError('updateRequestStatus', 'ID not found: ' + id);
  }
}

function getRequestById(id) {
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  const sheet = ss.getSheetByName(REQUEST_SHEET_NAME);
  const data = sheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === id) {
      return {
        id: data[i][0],
        timestamp: data[i][1],
        oldLabel: data[i][2],
        newLabel: data[i][3],
        user: data[i][4],
        fileId: data[i][5], 
        flow: data[i][6],
        status: data[i][7],
        reason: data[i][8],
        department: data[i][10],
        reviewerEmail: data[i][11],
        docName: data[i][12] // Column M
      };
    }
  }
  return null;
}

function logError(context, error) {
  console.error(context, error); 
  try {
    if (MASTER_SHEET_ID === 'YOUR_SPREADSHEET_ID_HERE') return;

    const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
    const sheet = ss.getSheetByName(LOG_SHEET_NAME);
    if(sheet) {
      sheet.appendRow([new Date(), context, error.toString()]);
    }
  } catch (loggingError) {
    console.error("FAILED TO LOG TO SHEET: " + loggingError.toString());
  }
}