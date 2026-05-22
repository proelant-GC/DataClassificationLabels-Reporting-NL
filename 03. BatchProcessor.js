/**
 * 03. BatchProcessor
 * Handles request processing by scanning for specific statuses.
 * Reads Departments and routes emails to specific reviewers.
 */

function processBatchQueue() {
  const startTime = new Date().getTime();
  
  if (!MASTER_SHEET_ID || MASTER_SHEET_ID === 'YOUR_SPREADSHEET_ID_HERE') {
    console.error("Master Sheet ID not configured.");
    return;
  }
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  const sheet = ss.getSheetByName(REQUEST_SHEET_NAME);
  if (!sheet) {
    console.error(`Sheet "${REQUEST_SHEET_NAME}" not found.`);
    return;
  }
  const data = sheet.getDataRange().getValues();
  let processedCount = 0;
  
  const reviewerMap = getDepartmentReviewerMap();

  console.log(`Starting Batch Scan. Total Rows: ${data.length}`);
  
  for (let i = 1; i < data.length; i++) { 
    if (new Date().getTime() - startTime > MAX_EXECUTION_TIME) {
      console.log('Time limit approaching. Stopping batch.');
      break; 
    }
    const row = data[i];
    const statusRaw = String(row[COL_STATUS] || '').trim();
    const status = statusRaw.toUpperCase();

    if ([STATUS.QUEUED, STATUS.APPROVED, STATUS.REJECTED, STATUS.PENDING].includes(status)) {
      
      console.log(`Processing Row ${i + 1} Status: [${status}]`);
      const requestId = row[COL_REQUEST_ID]; 
      const fileId = row[COL_FILE_ID]; 
      const oldL = String(row[COL_OLD_LABEL] || '').trim(); 
      const newL = String(row[COL_NEW_LABEL] || '').trim(); 
      const user = row[COL_USER]; 
      const flow = String(row[COL_FLOW] || '').trim().toUpperCase(); 
      const reason = row[COL_REASON]; 
      const revReason = row[COL_REV_REASON]; 
      const department = String(row[COL_DEPARTMENT] || '').trim(); 
      const docName = String(row[COL_DOC_NAME] || 'Unknown Document'); 
      
      let targetReviewer = String(row[COL_REVIEWER_EMAIL] || '').trim();
      
      if (!targetReviewer) {
        targetReviewer = reviewerMap[department] || REVIEWER_EMAIL;
        console.warn(`Row ${i+1}: Reviewer not in Col L. Fallback to map: ${targetReviewer}`);
      }

      try {
        // --- CASE 1: QUEUED OR PENDING ---
        if (status === STATUS.QUEUED || status === STATUS.PENDING) {
          
          if (flow === 'AUTOMATIC') {
            console.log(`-> Auto Flow for ${fileId} (Status: ${status})`);
            updateDataLabel(fileId, newL, user);
            
            sendEmail_ReviewerNotification(requestId, oldL, newL, user, fileId, reason, targetReviewer, docName);
            sendEmail_RequestorSuccess(user, oldL, newL, fileId, requestId, docName);

            sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.SUCCESS);

          } else {
            // MANUAL FLOW
            if (status === STATUS.PENDING) {
               console.log(`-> Manual Flow for ${fileId} is PENDING. Waiting for approval.`);
            } else {
               console.log(`-> Manual Flow for ${fileId}. Emailing ${targetReviewer}`);
               sendEmail_ApprovalNeeded(requestId, oldL, newL, user, fileId, reason, targetReviewer, docName);
               sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.PENDING);
            }
          }
        }

        // --- CASE 2: APPROVED ---
        else if (status === STATUS.APPROVED) {
          console.log(`-> Approved. Applying Label for ${fileId}`);
          updateDataLabel(fileId, newL, user); 
          sendEmail_RequestorSuccess(user, oldL, newL, fileId, requestId, docName);
          sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.SUCCESS);
        }

        // --- CASE 3: REJECTED ---
        else if (status === STATUS.REJECTED) {
          console.log(`-> Rejected. Notifying User ${user}`); 
          sendEmail_RequestorRejected(user, oldL, newL, fileId, revReason, docName);
          sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.REJECTED_SENT);
        }
        processedCount++;
      } catch (e) {
        console.error(`Error processing Row ${i+1}: ${e.message}`);
        sheet.getRange(i + 1, COL_STATUS + 1).setValue(STATUS.ERROR);
        
        if (typeof ERROR_EMAIL !== 'undefined' && ERROR_EMAIL) {
          try {
            // UPDATED REFERENCE: 07. ErrorEmail
            const template = HtmlService.createTemplateFromFile('07. ErrorEmail');
            template.rowNumber = i + 1;
            template.fileId = fileId;
            template.status = status;
            template.errorMessage = e.message;
            template.stackTrace = e.stack;
            MailApp.sendEmail({
              to: ERROR_EMAIL,
              subject: `[Script Error] Failed to process ${fileId}`,
              htmlBody: template.evaluate().getContent()
            });
          } catch (mailError) { console.error(mailError); }
        }
        sendEmail_RequestorFailed(user, oldL, newL, fileId, "An internal error occurred during processing.");
      }
    }
  }
  console.log(`Batch complete. Actions taken on ${processedCount} rows.`);
}

// --- EMAIL HELPERS ---

function sendEmail_ReviewerNotification(id, oldL, newL, user, fileId, reason, reviewerEmail, docName) {
  if (!reviewerEmail) return;
  
  // UPDATED REFERENCE: 12. AutoChangedEmail
  const template = HtmlService.createTemplateFromFile('12. AutoChangedEmail');
  template.oldL = oldL;
  template.newL = newL;
  template.user = user;
  template.fileId = fileId;
  template.docName = docName; // Pass doc name
  template.reason = reason;
  template.requestId = id;
  template.scriptUrl = ScriptApp.getService().getUrl();

  const subject = `[Auto-Changed] Label Change ${oldL} -> ${newL}`;
  const htmlBody = template.evaluate().getContent();

  MailApp.sendEmail({
    to: reviewerEmail, 
    subject: subject, 
    htmlBody: htmlBody
  });
}

function sendEmail_ApprovalNeeded(id, oldL, newL, user, fileId, reason, reviewerEmail, docName) {
  if (!reviewerEmail) return;
  
  // UPDATED REFERENCE: 10. ApprovalEmail
  const template = HtmlService.createTemplateFromFile('10. ApprovalEmail');
  template.oldL = oldL;
  template.newL = newL;
  template.user = user;
  template.reason = reason;
  template.fileId = fileId;
  template.docName = docName; // Pass doc name
  template.requestId = id;
  template.scriptUrl = ScriptApp.getService().getUrl();

  const subject = `[Approval Needed] Label Change ${oldL} -> ${newL}`;
  const htmlBody = template.evaluate().getContent();

  MailApp.sendEmail({
    to: reviewerEmail, 
    subject: subject, 
    htmlBody: htmlBody
  });
}

function sendEmail_RequestorSuccess(userEmail, oldL, newL, fileId, requestId, docName) {
  if (!userEmail || !userEmail.includes('@')) return;
  
  // UPDATED REFERENCE: 11. SuccessEmail
  const template = HtmlService.createTemplateFromFile('11. SuccessEmail');
  template.oldL = oldL;
  template.newL = newL;
  template.fileId = fileId;
  template.docName = docName; // Pass doc name

  const subject = `Approved - Request ${requestId} - Label Updated`;
  const htmlBody = template.evaluate().getContent();

  MailApp.sendEmail({ to: userEmail, subject: subject, htmlBody: htmlBody });
}

function sendEmail_RequestorRejected(userEmail, oldL, newL, fileId, reason, docName) {
   if (!userEmail || !userEmail.includes('@')) return;
  const subject = `[Rejected] Label Change Request Denied`;
  const body = `Your request to change label from ${oldL} to ${newL} for file "${docName}" (${fileId}) was rejected.\n\nReason: ${reason || 'No reason provided.'}`;
  MailApp.sendEmail(userEmail, subject, body);
}

function sendEmail_RequestorFailed(userEmail, oldL, newL, fileId, errorMessage) {
   if (!userEmail || !userEmail.includes('@')) return;
   const subject = `[Failed] Label Change Request Error`;
   const body = `Your request to change label from ${oldL} to ${newL} for file ${fileId} could not be completed.\n\nError: ${errorMessage}\n\nPlease contact support if this persists.`;
   MailApp.sendEmail(userEmail, subject, body);
}