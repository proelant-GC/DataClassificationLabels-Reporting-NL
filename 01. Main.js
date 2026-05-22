/**
 * 01. Main
 * Handles Web App entry points (doGet, doPost) and client-side handlers.
 */

function doGet(e) {
  try {
    if (MASTER_SHEET_ID === 'YOUR_SPREADSHEET_ID_HERE') {
      return HtmlService.createHtmlOutput('ERROR: MASTER_SHEET_ID is not configured in the script code.');
    }

    const params = e.parameter;
    const view = params.view || 'form';

    // --- STANDARD REVIEW VIEW ---
    if (view === 'review') {
      const template = HtmlService.createTemplateFromFile('06. Review'); 
      template.requestId = params.id;
      
      const requestData = getRequestById(params.id); 
      template.data = requestData; 
      
      return template.evaluate()
        .setTitle('Label Change Review')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
        
    } 
    // --- QUICK CONFIRM APPROVAL VIEW (From Email) ---
    else if (view === 'approve_confirm') {
      const requestId = params.id;
      const html = `
        <html>
          <head>
            <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
            <style>body { background-color: #f4f6f8; display: flex; align-items: center; justify-content: center; height: 100vh; }</style>
          </head>
          <body>
            <div class="card shadow p-4 text-center" style="max-width: 400px;">
              <h4 class="mb-3">Confirm Approval</h4>
              <p class="text-muted mb-4">Are you sure you want to approve this label change request?</p>
              <div id="btnArea">
                <button onclick="confirmApprove()" class="btn btn-success w-100 mb-2">Yes, Approve Request</button>
                <a href="${ScriptApp.getService().getUrl()}?view=review&id=${requestId}" class="btn btn-outline-secondary w-100">Review Details</a>
              </div>
              <div id="msg" class="mt-3"></div>
            </div>
            <script>
              function confirmApprove() {
                document.getElementById('btnArea').style.display = 'none';
                document.getElementById('msg').innerHTML = '<div class="spinner-border text-primary" role="status"></div><br>Processing...';
                const payload = { id: "${requestId}", action: 'APPROVE', reason: 'Quick Approval from Email' };
                google.script.run
                  .withSuccessHandler(function(res) {
                     document.getElementById('msg').innerHTML = '<div class="alert alert-success">Request Approved Successfully! You can close this window.</div>';
                  })
                  .withFailureHandler(function(err) {
                     document.getElementById('msg').innerHTML = '<div class="alert alert-danger">Error: ' + err.message + '</div>';
                  })
                  .handleReviewAction(payload);
              }
            </script>
          </body>
        </html>
      `;
      return HtmlService.createHtmlOutput(html)
        .setTitle('Confirm Approval')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }
    // --- DEFAULT FORM VIEW ---
    else {
      const template = HtmlService.createTemplateFromFile('05. Index');
      template.labels = SENSITIVITY_LEVELS; 
      
      // Inject Department List
      const depts = getDepartmentList();
      console.log('doGet loaded departments:', depts); // DEBUG LOG
      template.departments = depts;

      return template.evaluate()
        .setTitle('Request Label Change')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }
  } catch (error) {
    logError('doGet Error', error);
    return HtmlService.createHtmlOutput('An error occurred: ' + error.message);
  }
}

function doPost(e) {
  return ContentService.createTextOutput("Method not allowed.");
}

function handleUserRequest(formObject) {
  try {
    if (MASTER_SHEET_ID === 'YOUR_SPREADSHEET_ID_HERE') {
      throw new Error("Script is not configured. Please set MASTER_SHEET_ID.");
    }
    const result = processNewRequest(formObject);
    return { success: true, message: result.message, flow: result.flow };
  } catch (err) {
    try { logError('handleUserRequest', err); } catch(e) { console.error('Logging failed', e); }
    return { success: false, message: "Error: " + err.message };
  }
}

function handleReviewAction(data) {
  try {
    processReviewDecision(data);
    return { success: true, message: "Action processed successfully." };
  } catch (err) {
    try { logError('handleReviewAction', err); } catch(e) { console.error('Logging failed', e); }
    return { success: false, message: "Error: " + err.message };
  }
}