import api from '@/lib/api';

export const aiService = {
  async sendCommand(text) {
    const response = await api.post('/ai/command/', { text });
    return response.data;
  },

  async sendStructuredCommand(structured) {
    const response = await api.post('/ai/command/', { structured });
    return response.data;
  },

  /**
   * Complete a pending action with additional data
   * Used when the AI needs more info to complete a command
   */
  async completePendingAction(action, fields) {
    const structured = {
      action: action,
      fields: fields,
    };
    const response = await api.post('/ai/command/', { structured });
    return response.data;
  },
};

// Export convenience functions
export const executeAICommand = (text) => aiService.sendCommand(text);
export const completeAIAction = (action, fields) => aiService.completePendingAction(action, fields);

export default aiService;
