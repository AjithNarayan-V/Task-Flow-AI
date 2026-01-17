import { createContext, useContext, useState } from 'react';

const AIContext = createContext(null);

export function AIProvider({ children }) {
    const [history, setHistory] = useState([]);
    const [isProcessing, setIsProcessing] = useState(false);
    // Track pending actions that need more info from user
    const [pendingAction, setPendingAction] = useState(null);

    const clearHistory = () => {
        setHistory([]);
        setPendingAction(null);
    };

    const clearPendingAction = () => {
        setPendingAction(null);
    };

    const value = {
        history,
        setHistory,
        isProcessing,
        setIsProcessing,
        clearHistory,
        pendingAction,
        setPendingAction,
        clearPendingAction,
    };

    return (
        <AIContext.Provider value={value}>
            {children}
        </AIContext.Provider>
    );
}

export function useAI() {
    const context = useContext(AIContext);
    if (!context) {
        throw new Error('useAI must be used within an AIProvider');
    }
    return context;
}
