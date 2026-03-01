import { createStore } from 'vuex';
import auth from './modules/auth';
import chat from './modules/chat';
import socket from './modules/socket';

export default createStore({
  modules: {
    auth,
    chat,
    socket
  }
});
