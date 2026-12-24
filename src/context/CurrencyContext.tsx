import React, { createContext, useContext, useEffect, useState } from 'react';
import { CurrencyCode, formatMoney } from '../utils/currency';
import { loadStoredCurrency, saveStoredCurrency } from '../utils/storage';

interface CurrencyContextValue {
  currency: CurrencyCode;
  setCurrency: (next: CurrencyCode) => void;
  formatPrice: (usdAmount: number) => string;
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: 'USD',
  setCurrency: () => {},
  formatPrice: (usdAmount: number) => formatMoney(usdAmount, 'USD'),
});

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => loadStoredCurrency());

  useEffect(() => {
    saveStoredCurrency(currency);
  }, [currency]);

  const setCurrency = (next: CurrencyCode) => {
    setCurrencyState(next);
  };

  const formatPrice = (usdAmount: number) => formatMoney(usdAmount, currency);

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, formatPrice }}>
      {children}
    </CurrencyContext.Provider>
  );
};

export function useCurrency(): CurrencyContextValue {
  return useContext(CurrencyContext);
}
