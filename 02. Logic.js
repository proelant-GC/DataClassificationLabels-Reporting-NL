/**
 * 02. Logic
 * Core business logic for flows defined in the diagram.
 */

function processNewRequest(form) {
  const currentLabel = form.currentLabel;
  const newLabel = form.newLabel;
  const reason = form.reason;
  const department = form.department; 
  const userEmail = Session.getActiveUser().getEmail();
  
  const fileId = extractFileIdFromUrl(form.fileInput);
  if (!fileId) throw new Error("Invalid File Link provided.");

  // Fetch Document Name (Updated to use userEmail for impersonation)
  const docName = getDocName(fileId, userEmail);

  const flowType = determineFlowType(currentLabel, newLabel);
  
  // Lookup Reviewer
  const reviewerMap = getDepartmentReviewerMap();
  const targetReviewer = reviewerMap[department] || REVIEWER_EMAIL;

  // Log Request
  const requestId = logRequestToSheet({
    user: userEmail,
    fileId: fileId,
    docName: docName, // Pass doc name
    oldLabel: currentLabel,
    newLabel: newLabel,
    reason: reason,
    flow: flowType,
    status: STATUS.QUEUED,
    department: department,
    reviewerEmail: targetReviewer
  });

  return { 
    success: true, 
    message: `Verzoek is succesvol verzonden (ID: ${requestId}). Je ontvangt een mail eens het verzoek is verwerkt.`, 
    flow: flowType,
    requestId: requestId
  };
}

function determineFlowType(oldL, newL) {
  if (oldL.startsWith('S4')) return 'AUTOMATIC';
  if (oldL.startsWith('S3') && newL.startsWith('S2')) return 'AUTOMATIC';
  if (oldL.startsWith('S3') && newL.startsWith('S1')) return 'AUTOMATIC';
  if (oldL.startsWith('S2') && newL.startsWith('S1')) return 'AUTOMATIC';
  if (oldL.startsWith('S1')) return 'MANUAL';
  if (oldL.startsWith('S2') && (newL.startsWith('S3') || newL.startsWith('S4'))) return 'MANUAL';
  return 'MANUAL'; 
}

function processReviewDecision(data) {
  const req = getRequestById(data.id);
  if (!req) throw new Error("Request not found");

  const action = data.action; 
  const reviewerReason = data.reason || "No reason provided";

  if (action === 'APPROVE') {
    updateDataLabel(req.fileId, req.newLabel, req.user);
    updateRequestStatus(data.id, STATUS.APPROVED, reviewerReason);
  } 
  else if (action === 'DENY') {
    updateRequestStatus(data.id, STATUS.DENIED, reviewerReason);
    MailApp.sendEmail(req.user, `Verzoek is geweigerd`, `Uw verzoek tot aanpassing van de data classificatie label naar ${req.newLabel} is geweigerd.\nReden: ${reviewerReason}`);
  } 
  else if (action === 'REVERT') {
    updateDataLabel(req.fileId, req.oldLabel, req.user); 
    updateRequestStatus(data.id, STATUS.REVERTED, reviewerReason);
    MailApp.sendEmail(req.user, `Aanpassing in ongedaan gemaakt`, `Uw aanpassing ${req.newLabel} is teruggedraait ${req.oldLabel}.\nReden: ${reviewerReason}`);
  }
}