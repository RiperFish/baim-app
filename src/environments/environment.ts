export const environment = {
  production: false,

  //apiUrl: 'http://localhost:8080/api',
   apiUrl: 'https://demo.baims.bz/api',

  grails: {
    //baseUrl: 'http://localhost:8080',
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
