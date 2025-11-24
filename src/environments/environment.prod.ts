export const environment = {
  production: true,

  apiUrl: 'https://demo.baims.bz/api',

  grails: {
    baseUrl: 'https://demo.baims.bz',
    loginUrl: '/api/login',
    logoutUrl: '/logout',
    refreshUrl: '/tokenRefresh',
    userInfoUrl: '/userProfile',
  },

  security: {
    tokenKey: 'agriculture_auth_token',
    refreshTokenKey: 'agriculture_refresh_token',
  },

  features: {
    enableOfflineMode: false,
  }
};
