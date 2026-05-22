/**
 * 08. FileAccess
 * Handles request processing by scanning for specific statuses.
 */

/**
 * Retrieves file name by impersonating a user via Service Account
 */
function getFileNameAsUser(fileId, userEmail) {
  try {
    // Obtain service scoped to the specific user
    const service = getOAuthService(userEmail);
    
    if (!service.hasAccess()) {
      console.warn('OAuth Access Check Failed for: ' + userEmail + '. Error: ' + service.getLastError());
      return null;
    }
    
    // Call Drive API (v3) to get only the 'name' field
    const url = `https://www.googleapis.com/drive/v3/files/${fileId}?fields=name`;
    const params = {
      method: 'get',
      headers: { Authorization: 'Bearer ' + service.getAccessToken() },
      muteHttpExceptions: true
    };
    
    const response = UrlFetchApp.fetch(url, params);
    if (response.getResponseCode() === 200) {
      const data = JSON.parse(response.getContentText());
      return data.name;
    } else {
      console.warn(`Drive API Error (${response.getResponseCode()}): ${response.getContentText()}`);
    }
  } catch (e) {
    console.warn("getFileNameAsUser Exception: " + e.toString());
  }
  return null;
}

function addEditorToFile(email, fileId, subject) 
{
  var service = getOAuthService(subject);
  if (!service.hasAccess()) {
    Logger.log('💥 Authentication Failed: ' + service.getLastError());
    return;
  }
  var token = service.getAccessToken();
  var url = 'https://www.googleapis.com/drive/v3/files/' + fileId + '/permissions';
  var payload = {
    role: 'writer',
    type: 'user',
    emailAddress: email
  };
  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + token
    },
    payload: JSON.stringify(payload)
  };
  var response = UrlFetchApp.fetch(url, options);

  if (response.getResponseCode() === 200) {
    Logger.log('Successfully added ' + email + ' as editor to file ' + fileId);
  } else {
    throw new Error('Failed to add editor: ' + response.getContentText());
  }
}

function removeEditorFromFile(email, fileId, subject) 
{
  var service = getOAuthService(subject);
  if (!service.hasAccess()) {
    Logger.log('💥 Authentication Failed: ' + service.getLastError());
    return;
  }
  var token = service.getAccessToken();

  var listUrl = 'https://www.googleapis.com/drive/v3/files/' + fileId + '/permissions?fields=permissions(id,emailAddress)';
  var listOptions = {
    method: 'get',
    headers: { Authorization: 'Bearer ' + token }
  };

  var listResponse = UrlFetchApp.fetch(listUrl, listOptions);
  var permissions = JSON.parse(listResponse.getContentText()).permissions;

  var permissionId = null;
  if (permissions) {
    for (var i = 0; i < permissions.length; i++) {
      if (permissions[i].emailAddress === email) {
        permissionId = permissions[i].id;
        break;
      }
    }
  }

  if (!permissionId) {
    Logger.log('⚠️ Email ' + email + ' not found on this file. No action taken.');
    return;
  }

  var deleteUrl = 'https://www.googleapis.com/drive/v3/files/' + fileId + '/permissions/' + permissionId;
  var deleteOptions = {
    method: 'delete',
    headers: { Authorization: 'Bearer ' + token }
  };

  var deleteResponse = UrlFetchApp.fetch(deleteUrl, deleteOptions);

  if (deleteResponse.getResponseCode() === 204 || deleteResponse.getResponseCode() === 200) {
    Logger.log('✅ Successfully removed editor rights for: ' + email);
  } else {
    throw new Error('Failed to remove editor: ' + deleteResponse.getContentText());
  }
}