/**
 * 04. Utilities
 * Helpers voor Sheets, Logging, Toegang tot gegevens, en Drive Labels.
 */

/**
 * Helper om de documentnaam veilig op te halen.
 * 1. Probeert directe toegang als Script-beheerder (DriveApp).
 * 2. Indien beperkt, valt terug op impersonatie van de aanvrager (via OAuth/FileAccess).
 */
function getDocName(fileId, userEmail) {
  try {
    // 1. Probeer directe toegang (snelste methode, werkt als de beheerder toegang heeft)
    return DriveApp.getFileById(fileId).getName();
  } catch (e) {
    // 2. Terugvallen: Gebruik Service Account om de aanvrager te impersoneren
    // Dit lost situaties op waarin het bestand privé is voor de aanvrager
    if (userEmail) {
      console.log(`Directe toegang mislukt. Impersonatie van ${userEmail} proberen voor bestand ${fileId}`);
      const name = getFileNameAsUser(fileId, userEmail);
      if (name) return name;
    }
    
    console.warn(`Kon naam voor bestand ${fileId} niet ophalen: ${e.message}`);
    return "Onbekend document (Toegang beperkt)";
  }
}

/**
 * Helper om de lijst met afdelingen op te halen voor de dropdown
 * Leest uit PARAMETER_SHEET_NAME, Kolom E
 */
function getDepartmentList() {
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  const sheet = ss.getSheetByName(PARAMETER_SHEET_NAME);
  if (!sheet) return [];
  
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  // Haal waarden op uit Kolom E (index 4 + 1 = 5) beginnend bij rij 2
  const values = sheet.getRange(2, COL_PARAM_DEPT + 1, lastRow - 1, 1).getValues();
  
  // Filter lege waarden en retourneer platte array
  return values.map(r => r[0]).filter(String);
}

/**
 * Helper om de kaart van Afdelingen naar Beoordelaars op te halen
 * Retourneert object: { "Marketing": "bob@example.com", "IT": "alice@example.com" }
 */
function getDepartmentReviewerMap() {
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  const sheet = ss.getSheetByName(PARAMETER_SHEET_NAME);
  if (!sheet) return {};
  
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return {};

  // Haal kolommen E en F op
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
 * Inkapselende functie die eerst de scriptUser/Admin toevoegt als bewerker,
 * het classificatielabel (DCL) bijwerkt en vervolgens de bewerker weer verwijdert.
 */
function updateDataLabel(fileId, labelChoiceName, userEmail) 
{
    const isSameUser = (SCRIPT_USER.toLowerCase().trim() === userEmail.toLowerCase().trim());
    let addedPermission = false;

    // Stap 1: Voeg beheerder toe aan bestand om voldoende rechten te verlenen (alleen als het niet dezelfde gebruiker is)
    if (!isSameUser) {
      try {
        console.log('Proberen om '+SCRIPT_USER+' toe te voegen aan bestand-ID '+fileId+ ' als gebruiker '+userEmail);
        addEditorToFile(SCRIPT_USER, fileId, userEmail);
        addedPermission = true;
      } catch (e) {
        console.warn('Opmerking: Kon beheerder niet expliciet toevoegen (heeft mogelijk al toegang of is de eigenaar): ' + e.message);
      }
    } else {
      console.log('SCRIPT_USER is identiek aan userEmail. Toevoegen van editor overgeslagen.');
    }
    
    // Stap 2: Update het label
    console.log('Label proberen te wijzigen voor bestand-ID '+fileId);
    updateDCL(fileId, labelChoiceName, userEmail); 
    
    // Stap 3: Verwijder de beheerder als bewerker van het bestand (alleen als deze in stap 1 is toegevoegd)
    if (!isSameUser && addedPermission) {
      try {
        console.log('Proberen om '+SCRIPT_USER+' te verwijderen van bestand-ID '+fileId+ ' als gebruiker '+userEmail);
        removeEditorFromFile(SCRIPT_USER, fileId, userEmail);
      } catch (e) {
        console.warn('Opmerking: Kon beheerder niet verwijderen (rechten zijn mogelijk overgeërfd of niet direct aanpasbaar): ' + e.message);
      }
    } else {
      console.log('Verwijderen van editor overgeslagen (zelfde gebruiker of geen rechten toegevoegd in stap 1).');
    }
}

function updateDCL(fileId, labelChoiceName, userEmail) {
  try {
    const choiceId = LABEL_VALUE_MAP[labelChoiceName];
    if (!choiceId) {
      console.error(`Fout: "${labelChoiceName}" is niet gedefinieerd in LABEL_VALUE_MAP.`);
      return;
    }
    console.log(`Labelkeuze toepassen: "${labelChoiceName}" (ID: ${choiceId})`);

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
    console.log(`Succes! Classificatie "${labelChoiceName}" toegepast op bestand ${fileId}.`);
  } catch (error) {
    console.error("Fout bij bijwerken van label:", error.toString());
    if (error.details) {
      console.error("Details:", JSON.stringify(error.details, null, 2));
    }
    throw error; // Opnieuw gooien zodat batchprocessor weet dat de label-update zelf mislukt is
  }
}

function extractFileIdFromUrl(url) {
  if (!url) return null;
  const match = url.match(/[-\w]{25,}/);
  return match ? match[0] : null;
}

function setupSheetStructure() {
  if (MASTER_SHEET_ID === 'YOUR_SPREADSHEET_ID_HERE') {
    SpreadsheetApp.getUi().alert('Update eerst de MASTER_SHEET_ID in "00. Parameters & Menu".');
    return;
  }
  
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  
  // 1. Verzoeken Blad (Requests)
  let reqSheet = ss.getSheetByName(REQUEST_SHEET_NAME);
  if (!reqSheet) {
    reqSheet = ss.insertSheet(REQUEST_SHEET_NAME);
    reqSheet.appendRow(['ID', 'Timestamp', 'Old Label', 'New Label', 'User', 'File ID', 'Flow Type', 'Status', 'Reason', 'Reviewer Reason', 'Requestor Department', 'Reviewer Email', 'Document Name']);
    reqSheet.setFrozenRows(1);
  } else {
    // Migratiecontrole
    const headers = reqSheet.getRange(1, 1, 1, reqSheet.getLastColumn()).getValues()[0];
    if (headers.length < 13) {
       reqSheet.getRange(1, 13).setValue('Document Name'); // M
    }
  }

  // 2. Parameters Blad
  let paramSheet = ss.getSheetByName(PARAMETER_SHEET_NAME);
  if (!paramSheet) {
    paramSheet = ss.insertSheet(PARAMETER_SHEET_NAME);
  }
  
  // Vul parameters als deze leeg zijn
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

  // 3. Log Blad
  let logSheet = ss.getSheetByName(LOG_SHEET_NAME);
  if (!logSheet) {
    logSheet = ss.insertSheet(LOG_SHEET_NAME);
    logSheet.appendRow(['Timestamp', 'Context', 'Message']);
    logSheet.setFrozenRows(1);
  }

  // 4. Data Blad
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
      data.department,    // Kolom K
      data.reviewerEmail, // Kolom L
      data.docName        // Kolom M
    ]);
  } catch (e) {
    logError('logRequestToSheet Lock Failed', e);
    throw new Error("Server druk bezet, probeer het later nog eens.");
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
    logError('updateRequestStatus', 'ID niet gevonden: ' + id);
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
        docName: data[i][12] // Kolom M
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
    console.error("LOGGEN NAAR SHEET MISLUKT: " + loggingError.toString());
  }
}