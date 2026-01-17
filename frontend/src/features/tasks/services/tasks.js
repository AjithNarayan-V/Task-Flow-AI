import api from '@/lib/api';

export const taskService = {
  async getTasks(params = {}) {
    const response = await api.get('/tasks/', { params });
    return response.data;
  },

  async getTask(id) {
    const response = await api.get(`/tasks/${id}/`);
    return response.data;
  },

  async createTask(data) {
    const response = await api.post('/tasks/', data);
    return response.data;
  },

  async updateTask(id, data) {
    const response = await api.patch(`/tasks/${id}/`, data);
    return response.data;
  },

  async deleteTask(id) {
    await api.delete(`/tasks/${id}/`);
  },

  async changeState(id, newState) {
    const response = await api.post(`/tasks/${id}/change_state/`, {
      new_state: newState,
    });
    return response.data;
  },
};

// Export individual functions for convenience
export const getTasks = (params) => taskService.getTasks(params);
export const getTask = (id) => taskService.getTask(id);
export const createTask = (data) => taskService.createTask(data);
export const updateTask = (id, data) => taskService.updateTask(id, data);
export const deleteTask = (id) => taskService.deleteTask(id);
export const changeTaskState = (id, newState) => taskService.changeState(id, newState);

export default taskService;
