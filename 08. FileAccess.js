/**
 * 08. FileAccess
 * Behandelt verzoeken voor bestandsbeheer en machtigingen via Drive API v3.
 */

/**
 * Haalt de bestandsnaam veilig op door een gebruiker te impersoneren via de Service Account
 */
function getFileNameAsUser(fileId, userEmail) {
  try {
    // Verkrijg OAuth-service geconfigureerd voor de specifieke gebruiker
    const service = getOAuthService(userEmail);
    
    if (!service.hasAccess()) {
      console.warn('OAuth Access Check mislukt voor: ' + userEmail + '. Fout: ' + service.getLastError());
      return null;
    }
    
    // Roep Drive API (v3) aan om alleen het 'name' veld op te vragen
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
      console.warn(`Drive API Fout (${response.getResponseCode()}): ${response.getContentText()}`);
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
    Logger.log('💥 Authenticatie mislukt: ' + service.getLastError());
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
    Logger.log('Met succes ' + email + ' toegevoegd als bewerker aan bestand ' + fileId);
  } else {
    throw new Error('Mislukt om bewerker toe te voegen: ' + response.getContentText());
  }
}

function removeEditorFromFile(email, fileId, subject) 
{
  var service = getOAuthService(subject);
  if (!service.hasAccess()) {
    Logger.log('💥 Authenticatie mislukt: ' + service.getLastError());
    return;
  }
  var token = service.getAccessToken();

  // Vraag ID, e-mailadres én de rol op om te voorkomen dat we de eigenaar proberen te verwijderen
  var listUrl = 'https://www.googleapis.com/drive/v3/files/' + fileId + '/permissions?fields=permissions(id,emailAddress,role)';
  var listOptions = {
    method: 'get',
    headers: { Authorization: 'Bearer ' + token }
  };

  var listResponse = UrlFetchApp.fetch(listUrl, listOptions);
  var permissions = JSON.parse(listResponse.getContentText()).permissions;

  var permissionId = null;
  if (permissions) {
    for (var i = 0; i < permissions.length; i++) {
      if (permissions[i].emailAddress && permissions[i].emailAddress.toLowerCase().trim() === email.toLowerCase().trim()) {
        // Veiligheidsklep: als deze gebruiker de eigenaar (owner) is, sla de verwijdering over
        if (permissions[i].role === 'owner') {
          Logger.log('⚠️ Machtiging voor ' + email + ' betreft de bestandseigenaar. Verwijdering overgeslagen.');
          return;
        }
        permissionId = permissions[i].id;
        break;
      }
    }
  }

  if (!permissionId) {
    Logger.log('⚠️ E-mail ' + email + ' niet rechtstreeks gevonden op dit bestand. Geen actie ondernomen.');
    return;
  }

  var deleteUrl = 'https://www.googleapis.com/drive/v3/files/' + fileId + '/permissions/' + permissionId;
  var deleteOptions = {
    method: 'delete',
    headers: { Authorization: 'Bearer ' + token }
  };

  var deleteResponse = UrlFetchApp.fetch(deleteUrl, deleteOptions);

  if (deleteResponse.getResponseCode() === 204 || deleteResponse.getResponseCode() === 200) {
    Logger.log('✅ Met succes de schrijfrechten ingetrokken voor: ' + email);
  } else {
    throw new Error('Mislukt om bewerker te verwijderen: ' + deleteResponse.getContentText());
  }
}