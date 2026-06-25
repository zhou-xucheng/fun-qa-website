const TOKEN_KEY = 'fun_qa_token';
const USER_KEY = 'fun_qa_user';

const authStore = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  
  setToken: (token) => {
    localStorage.setItem(TOKEN_KEY, token);
  },
  
  clearToken: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  
  getUser: () => {
    const userStr = localStorage.getItem(USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  },
  
  setUser: (user) => {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  
  logout: () => {
    authStore.clearToken();
  },
  
  isLoggedIn: () => !!localStorage.getItem(TOKEN_KEY)
};

export default authStore;
