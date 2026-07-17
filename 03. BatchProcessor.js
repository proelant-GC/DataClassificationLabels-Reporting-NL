/**
 * 03. BatchProcessor
 * Verwerkt de aanvraagwachtrij door te zoeken naar specifieke statussen.
 * Leest Afdelingen en stuurt e-mails door naar specifieke beoordelaars.
 */

function processBatchQueue() {
  const startTime = new Date().getTime();
  
  if (!MASTER_SHEET_ID || MASTER_SHEET_ID === 'YOUR_SPREADSHEET_ID_HERE') {
    console.error("Master Sheet ID is niet geconfigureerd.");
    return;
  }
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  const sheet = ss.getSheetByName(REQUEST_SHEET_NAME);
  if (!sheet) {
    console.error(`Blad "${REQUEST_SHEET_NAME}" niet gevonden.`);
    return;
  }
  const data = sheet.getDataRange().getValues();
  let processedCount = 0;
  
  const reviewerMap = getDepartmentReviewerMap();

  console.log(`Start Batch Scan. Totaal aantal rijen: ${data.length}`);
  
  for (let i = 1; i < data.length; i++) { 
    if (new Date().getTime() - startTime > MAX_EXECUTION_TIME) {
      console.log('Tijdlimiet naderkt. Batchverwerking gestopt.');
      break; 
    }
    const row = data[i];
    const statusRaw = String(row[COL_STATUS] || '').trim();
    const status = statusRaw.toUpperCase();

    if ([STATUS.QUEUED, STATUS.APPROVED, STATUS.REJECTED, STATUS.PENDING].includes(status)) {
      
      console.log(`Rij ${i + 1} verwerken. Status: [${status}]`);
      const requestId = row[COL_REQUEST_ID]; 
      const fileId = row[COL_FILE_ID]; 
      const oldL = String(row[COL_OLD_LABEL] || '').trim(); 
      const newL = String(row[COL_NEW_LABEL] || '').trim(); 
      const user = row[COL_USER]; 
      const flow = String(row[COL_FLOW] || '').trim().toUpperCase(); 
      const reason = row[COL_REASON]; 
      const revReason = row[COL_REV_REASON]; 
      const department = String(row[COL_DEPARTMENT] || '').trim(); 
      const docName = String(row[COL_DOC_NAME] || 'Onbekend document'); 
      
      let targetReviewer = String(row[COL_REVIEWER_EMAIL] || '').trim();
      
      if (!targetReviewer) {
        targetReviewer = reviewerMap[department] || REVIEWER_EMAIL;
        console.warn(`Rij ${i+1}: Beoordelaar niet in Kolom L. Teruggevallen op kaart: ${targetReviewer}`);
      }

      try {
        // --- SCENARIO 1: IN WACHTRIJ (QUEUED) OF IN BEHANDELING (PENDING) ---
        if (status === STATUS.QUEUED || status === STATUS.PENDING) {
          
          if (flow === 'AUTOMATIC') {
            console.log(`-> Automatische flow voor ${fileId} (Status: ${status})`);
            updateDataLabel(fileId, newL, user);
            
            sendEmail_ReviewerNotification(requestId, oldL, newL, user, fileId, reason, targetReviewer, docName);
            sendEmail_RequestorSuccess(user, oldL, newL, fileId, requestId, docName);

            sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.SUCCESS);

          } else {
            // HANDMATIGE FLOW
            if (status === STATUS.PENDING) {
               console.log(`-> Handmatige flow voor ${fileId} is IN BEHANDELING. Wacht op goedkeuring.`);
            } else {
               console.log(`-> Handmatige flow voor ${fileId}. Beoordelaar mailen: ${targetReviewer}`);
               sendEmail_ApprovalNeeded(requestId, oldL, newL, user, fileId, reason, targetReviewer, docName);
               sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.PENDING);
            }
          }
        }

        // --- SCENARIO 2: GOEDGEKEURD (APPROVED) ---
        else if (status === STATUS.APPROVED) {
          console.log(`-> Goedgekeurd. Label toepassen voor ${fileId}`);
          updateDataLabel(fileId, newL, user); 
          sendEmail_RequestorSuccess(user, oldL, newL, fileId, requestId, docName);
          sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.SUCCESS);
        }

        // --- SCENARIO 3: AFGEWEZEN (REJECTED) ---
        else if (status === STATUS.REJECTED) {
          console.log(`-> Geweigerd. Gebruiker ${user} informeren`); 
          sendEmail_RequestorRejected(user, oldL, newL, fileId, revReason, docName);
          sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.REJECTED_SENT);
        }
        processedCount++;
      } catch (e) {
        console.error(`Fout bij verwerken van Rij ${i+1}: ${e.message}`);
        sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.ERROR);
        
        if (typeof ERROR_EMAIL !== 'undefined' && ERROR_EMAIL) {
          try {
            const template = HtmlService.createTemplateFromFile('07. ErrorEmail');
            template.rowNumber = i + 1;
            template.fileId = fileId;
            template.status = status;
            template.errorMessage = e.message;
            template.stackTrace = e.stack;
            MailApp.sendEmail({
              to: ERROR_EMAIL,
              subject: `[Systeemfout] Verwerking mislukt voor ${fileId}`,
              htmlBody: template.evaluate().getContent()
            });
          } catch (mailError) { console.error(mailError); }
        }
        sendEmail_RequestorFailed(user, oldL, newL, fileId, "Er is een interne fout opgetreden tijdens de verwerking.");
      }
    }
  }
  console.log(`Batch voltooid. Acties uitgevoerd op ${processedCount} rijen.`);
}

// --- E-MAIL HULPFUNCTIES ---

function sendEmail_ReviewerNotification(id, oldL, newL, user, fileId, reason, reviewerEmail, docName) {
  if (!reviewerEmail) return;
  
  const template = HtmlService.createTemplateFromFile('12. AutoChangedEmail');
  template.oldL = oldL;
  template.newL = newL;
  template.user = user;
  template.fileId = fileId;
  template.docName = docName;
  template.reason = reason;
  template.requestId = id;
  template.scriptUrl = ScriptApp.getService().getUrl();

  const subject = `[Automatisch Gewijzigd] Labelwijziging ${oldL} -> ${newL}`;
  const htmlBody = template.evaluate().getContent();

  MailApp.sendEmail({
    to: reviewerEmail, 
    subject: subject, 
    htmlBody: htmlBody
  });
}

function sendEmail_ApprovalNeeded(id, oldL, newL, user, fileId, reason, reviewerEmail, docName) {
  if (!reviewerEmail) return;
  
  const template = HtmlService.createTemplateFromFile('10. ApprovalEmail');
  template.oldL = oldL;
  template.newL = newL;
  template.user = user;
  template.reason = reason;
  template.fileId = fileId;
  template.docName = docName;
  template.requestId = id;
  template.scriptUrl = ScriptApp.getService().getUrl();

  const subject = `[Goedkeuring Vereist] Labelwijziging ${oldL} -> ${newL}`;
  const htmlBody = template.evaluate().getContent();

  MailApp.sendEmail({
    to: reviewerEmail, 
    subject: subject, 
    htmlBody: htmlBody
  });
}

function sendEmail_RequestorSuccess(userEmail, oldL, newL, fileId, requestId, docName) {
  if (!userEmail || !userEmail.includes('@')) return;
  
  const template = HtmlService.createTemplateFromFile('11. SuccessEmail');
  template.oldL = oldL;
  template.newL = newL;
  template.fileId = fileId;
  template.docName = docName;

  const subject = `Goedgekeurd - Aanvraag ${requestId} - Label Bijgewerkt`;
  const htmlBody = template.evaluate().getContent();

  MailApp.sendEmail({ to: userEmail, subject: subject, htmlBody: htmlBody });
}

function sendEmail_RequestorRejected(userEmail, oldL, newL, fileId, reason, docName) {
  if (!userEmail || !userEmail.includes('@')) return;
  const subject = `[Geweigerd] Aanvraag Labelwijziging Afgewezen`;
  const body = `Uw verzoek om het label te wijzigen van ${oldL} naar ${newL} voor het bestand "${docName}" (${fileId}) is geweigerd.\n\nReden: ${reason || 'Geen reden opgegeven.'}`;
  MailApp.sendEmail(userEmail, subject, body);
}

function sendEmail_RequestorFailed(userEmail, oldL, newL, fileId, errorMessage) {
  if (!userEmail || !userEmail.includes('@')) return;
  const subject = `[Mislukt] Fout bij Aanvraag Labelwijziging`;
  const body = `Uw verzoek om het label te wijzigen van ${oldL} naar ${newL} voor het bestand ${fileId} kon niet worden voltooid.\n\nFoutmelding: ${errorMessage}\n\nNeem contact op met de beheerder als dit probleem aanhoudt.`;
  MailApp.sendEmail(userEmail, subject, body);
}