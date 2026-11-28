import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AVALANCHE_FUJI } from '../config/network';
import {
  connectInjectedWallet,
  fetchWalletSnapshot,
  getInjectedProvider,
  switchToAvalancheFuji,
} from '../services/blockchain/wallet';
import { TxNotification, TxStatus, WalletState } from '../types/squadvault';

interface WalletContextValue extends WalletState {
  isOnFuji: boolean;
  notifications: TxNotification[];
  connect: () => Promise<void>;
  disconnect: () => void;
  switchToFuji: () => Promise<void>;
  refreshWallet: () => Promise<void>;
  pushNotification: (
    title: string,
    message: string,
    status: TxStatus,
    txHash?: string
  ) => string;
  updateNotification: (
    id: string,
    updates: Partial<Pick<TxNotification, 'title' | 'message' | 'status' | 'txHash'>>
  ) => void;
  dismissNotification: (id: string) => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

const initialState: WalletState = {
  address: null,
  chainId: null,
  balanceAvax: null,
  walletProviderName: null,
  isConnecting: false,
  isSwitchingNetwork: false,
  error: null,
};

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [wallet, setWallet] = useState<WalletState>(initialState);
  const [notifications, setNotifications] = useState<TxNotification[]>([]);

  const pushNotification = useCallback(
    (title: string, message: string, status: TxStatus, txHash?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setNotifications((prev) => [
        { id, title, message, status, txHash, timestamp: Date.now() },
        ...prev.slice(0, 4),
      ]);
      return id;
    },
    []
  );

  const updateNotification = useCallback(
    (
      id: string,
      updates: Partial<Pick<TxNotification, 'title' | 'message' | 'status' | 'txHash'>>
    ) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, ...updates } : n))
      );
    },
    []
  );

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const connect = useCallback(async () => {
    setWallet((prev) => ({ ...prev, isConnecting: true, error: null }));
    try {
      const result = await connectInjectedWallet();
      setWallet({
        address: result.address,
        chainId: result.chainId,
        balanceAvax: result.balanceAvax,
        walletProviderName: result.providerName,
        isConnecting: false,
        isSwitchingNetwork: false,
        error: null,
      });
      pushNotification(
        `${result.providerName} Connected`,
        `Active account ${result.address.slice(0, 6)}...${result.address.slice(-4)}`,
        'confirmed'
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to connect wallet.';
      setWallet((prev) => ({ ...prev, isConnecting: false, error: message }));
      pushNotification('Wallet Connection Failed', message, 'error');
    }
  }, [pushNotification]);

  const disconnect = useCallback(() => {
    setWallet(initialState);
    pushNotification('Wallet Disconnected', 'Session cleared locally.', 'info');
  }, [pushNotification]);

  const refreshWallet = useCallback(async () => {
    if (!wallet.address) return;
    try {
      const snap = await fetchWalletSnapshot(wallet.address);
      setWallet((prev) => ({
        ...prev,
        chainId: snap.chainId,
        balanceAvax: snap.balanceAvax,
      }));
    } catch {
      // Keep existing state if silent background refresh fails
    }
  }, [wallet.address]);

  const switchToFuji = useCallback(async () => {
    setWallet((prev) => ({ ...prev, isSwitchingNetwork: true, error: null }));
    try {
      await switchToAvalancheFuji();
      if (wallet.address) {
        const snap = await fetchWalletSnapshot(wallet.address);
        setWallet((prev) => ({
          ...prev,
          chainId: snap.chainId,
          balanceAvax: snap.balanceAvax,
          isSwitchingNetwork: false,
        }));
      } else {
        setWallet((prev) => ({
          ...prev,
          chainId: AVALANCHE_FUJI.chainId,
          isSwitchingNetwork: false,
        }));
      }
      pushNotification(
        'Switched to Avalanche Fuji',
        `Connected to Chain ID ${AVALANCHE_FUJI.chainId}`,
        'confirmed'
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to switch network to Avalanche Fuji.';
      setWallet((prev) => ({
        ...prev,
        isSwitchingNetwork: false,
        error: message,
      }));
      pushNotification('Network Switch Failed', message, 'error');
    }
  }, [wallet.address, pushNotification]);

  useEffect(() => {
    const { provider } = getInjectedProvider();
    if (!provider?.on || !provider?.removeListener) return;

    const handleAccountsChanged = (accountsRaw: unknown) => {
      const accounts = accountsRaw as string[];
      if (!accounts || accounts.length === 0) {
        setWallet(initialState);
        return;
      }
      const nextAddress = accounts[0];
      void fetchWalletSnapshot(nextAddress)
        .then((snap) => {
          setWallet((prev) => ({
            ...prev,
            address: nextAddress,
            chainId: snap.chainId,
            balanceAvax: snap.balanceAvax,
          }));
        })
        .catch(() => {
          setWallet((prev) => ({ ...prev, address: nextAddress }));
        });
    };

    const handleChainChanged = (chainIdHexRaw: unknown) => {
      const chainIdHex = String(chainIdHexRaw);
      const parsed = parseInt(chainIdHex, 16);
      setWallet((prev) => ({ ...prev, chainId: Number.isNaN(parsed) ? null : parsed }));
      if (wallet.address) {
        void fetchWalletSnapshot(wallet.address).then((snap) => {
          setWallet((prev) => ({
            ...prev,
            chainId: snap.chainId,
            balanceAvax: snap.balanceAvax,
          }));
        });
      }
    };

    provider.on('accountsChanged', handleAccountsChanged);
    provider.on('chainChanged', handleChainChanged);
    return () => {
      provider.removeListener?.('accountsChanged', handleAccountsChanged);
      provider.removeListener?.('chainChanged', handleChainChanged);
    };
  }, [wallet.address]);

  return (
    <WalletContext.Provider
      value={{
        ...wallet,
        isOnFuji: wallet.chainId === AVALANCHE_FUJI.chainId,
        notifications,
        connect,
        disconnect,
        switchToFuji,
        refreshWallet,
        pushNotification,
        updateNotification,
        dismissNotification,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error('useWallet must be used inside WalletProvider');
  }
  return ctx;
}
