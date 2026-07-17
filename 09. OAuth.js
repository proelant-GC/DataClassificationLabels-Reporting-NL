/**
 * 09. OAuth
 * Handles the oAuth flow for file access
 * * REQUIREMENTS:
 * 1. Library: Add the OAuth2 Library to your project.
 * - Library ID: 1B7FSrk5Zi6L1rSxxTDgDEUsPzlukDsi4KGuTMorsTQHhGBzBkMun4iDF
 */

function getOAuthService(user) 
{
  // Retrieve service account credentials from script properties
  // var scriptProperties = PropertiesService.getScriptProperties();
  // var PRIVATE_KEY = scriptProperties.getProperty('PRIVATE_KEY');
  // var CLIENT_EMAIL = scriptProperties.getProperty('CLIENT_EMAIL');
  var PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC9I0KoGvxJ0thF\nGHXr3ucpcfl7sbOtn2xIflY8aQf5eWrkQPGr5Ppyj3prmcG1VG8L5u/cc0ZwU3oN\nVweuPlF3lGRf7zrB2LhVvfN0pzuA6Q+Eti4zAUw0A335ffdnagINjz8IhHFNK5EB\n3TY4WiIc1WWEu99Zgtr6X+IUVwOsGfOmfLZAIOW/miUVi+bF3Cf5uWFS4s5du5/B\nuVECUr3CiKVlLOYQ7a2szTRVuetNJhxEQqBE0W1irQhkFpUkQon7bewYyRE5/Tcm\nszEON5eJUcpUehs96/SPeOBs94IREOCI8NBGBN8mKlznAmz/us7aR+9Ngpq+da+b\n6YL86GWlAgMBAAECggEANALMQ7oYAp0OiAGv+8ryOn1zI8a8KFSczFqhkD85yCrR\ncC9DxgdTr8kw2wIPOLQdTWKWN0Mj7aOm/qAeJpZQhNezuoXo3IGiP0Ha/ws12787\nWz1V+wSyVeNX8xHmxPNr2Rq5NLhnB9ehKqgQTvLKSq+MGTIou062tP9FBl7fTaXj\nmMA2mwn8TjyTJbiqdWYdceNiYjn2jpbNbnuaxJouukZWLtduH/7HV1XahERck+SO\njLJpn4twYCsO7EK+gLX95N5QOpqAqZn4VOGpDDuEgHpXslq93bT1zGZCmRk12AFt\pe7mDejQ0fsCwOtz8aOVeku+eot7noa7gXQf1FmwSQKBgQD09yGppjZNMVCJdP70\nWhq+kyv0/JmZN9YnwQo4lt9TQH1a6oQbJ068sTbQ5jsP2d3uhdrQuUEzuYSAG0yY\nsaTjEe676hJmtZUofXL2nzBMpRaVgLO23kFfnfKpUq3aaklACsgR0EvOAxuO6RZj\nzgybxdE3XHR3Ox0lRqCaN2WW/wKBgQDFqFdWMWrC8KEloyq7Y+9IDCtZViOU/p1k\nm+ZkL34qGL4YYEWvj+slSI+SevXpDhIGAlkPwHJ7PGn5DVxQUio29y/3YN/ta65Y\nCAadRcxGbmd3Wlh4w/glun5qtC+W/HIIicyjzNCUb3Q3iPTNYEd0QOhYrgJC2U8F\nzJUdRBVHWwKBgQCq6WYONI58ayTS0tMzb05rmsk3g6ozEZcUY4YbF4C3WC5d6XPE\ncjdoRYiGVavtkkdarP+PU0Gfshc1PlbBzmfJmfBkIZs3GAf6mRRF56lOQHyyUHqS\n4xzfdpcg9jOgSTnUOfF/JEJPeTGYEx5xAgkgAfPH2XTU32SlZlKVZoM1xwKBgF7N\nC/6aOxN+qDvOE6vHFbgfphb2GqDWshTUNV9t6/wy29IDMskupOC/+aSO9y0tg3WA\nYMkOS5pR8p3yS4l2ryqnykjDHQPZtsggKVP7ayuIvnVfTrm1fGpUFVgGTiEDuYng\n1dbmYFAhWMNeG9P5TqwyiX4nD4ySf7VPV2GvCumrAoGBAKkmjdRgENXUMBrl1Nxj\nMFN4LBaJOgstTBKAZvSw/TpM2MdxvJDTQA6c2YNmeYdqEu6CJkb+eVT8MYdGjcgR\nOL3WG5uK8hUdjFQWRaTQldkczDylwNu5QesBgfMG7109lF+o61jUaHYSrQjQ/0do\n+MUTvyqYXPziNzzbZFOx7w+M\n-----END PRIVATE KEY-----\n";
  var CLIENT_EMAIL = "dlc-automation-sa@dlc-classification-override.iam.gserviceaccount.com";

  // CRITIEKE FIX: Gebruik een dynamische, unieke servicenaam per geïmpersoneerde gebruiker
  // Dit voorkomt dat access tokens in de cache met elkaar botsen en overschreven worden
  var safeUserKey = user ? user.replace(/[^a-zA-Z0-9]/g, "_") : "default";
  var serviceName = "Service Account_" + safeUserKey;

  return OAuth2.createService(serviceName)
        .setTokenUrl('https://accounts.google.com/o/oauth2/token')
        .setAuthorizationBaseUrl('https://accounts.google.com/o/oauth2/auth')
        .setPrivateKey(PRIVATE_KEY)
        .setIssuer(CLIENT_EMAIL)
        .setSubject(user)
        .setCallbackFunction('authCallback')
        .setParam('access_type', 'offline')
        .setScope('https://www.googleapis.com/auth/drive');
}

function reset() 
{
  var service = getOAuthService();
  service.reset();
}