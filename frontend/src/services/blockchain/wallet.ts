import { BrowserProvider, Eip1193Provider, formatEther } from 'ethers';
import { AVALANCHE_FUJI } from '../../config/network';

export interface InjectedEthereum extends Eip1193Provider {
  isMetaMask?: boolean;
  isAvalanche?: boolean;
  isCoreWallet?: boolean;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    ethereum?: InjectedEthereum;
    avalanche?: InjectedEthereum;
  }
}

export function getInjectedProvider(): {
  provider: InjectedEthereum | null;
  name: 'MetaMask' | 'Core Wallet' | 'Injected Wallet' | null;
} {
  if (typeof window === 'undefined') {
    return { provider: null, name: null };
  }

  // Core Wallet injects window.avalanche or sets isAvalanche / isCoreWallet on window.ethereum
  const eth = window.ethereum ?? window.avalanche ?? null;
  if (!eth) {
    return { provider: null, name: null };
  }

  if (eth.isCoreWallet || eth.isAvalanche || window.avalanche === eth) {
    return { provider: eth, name: 'Core Wallet' };
  }
  if (eth.isMetaMask) {
    return { provider: eth, name: 'MetaMask' };
  }
  return { provider: eth, name: 'Injected Wallet' };
}

export async function connectInjectedWallet(): Promise<{
  address: string;
  chainId: number;
  balanceAvax: string;
  providerName: 'MetaMask' | 'Core Wallet' | 'Injected Wallet';
}> {
  const { provider: injected, name } = getInjectedProvider();
  if (!injected || !name) {
    throw new Error(
      'No EVM wallet detected. Please install MetaMask or Core Wallet to connect to Avalanche Fuji.'
    );
  }

  const browserProvider = new BrowserProvider(injected);
  const accounts = (await injected.request({
    method: 'eth_requestAccounts',
  })) as string[];

  if (!accounts || accounts.length === 0) {
    throw new Error('Wallet connection rejected or no accounts available.');
  }

  const address = accounts[0];
  const network = await browserProvider.getNetwork();
  const balanceWei = await browserProvider.getBalance(address);

  return {
    address,
    chainId: Number(network.chainId),
    balanceAvax: Number(formatEther(balanceWei)).toFixed(4),
    providerName: name,
  };
}

export async function fetchWalletSnapshot(address: string): Promise<{
  chainId: number;
  balanceAvax: string;
}> {
  const { provider: injected } = getInjectedProvider();
  if (!injected) {
    throw new Error('Wallet provider unavailable.');
  }
  const browserProvider = new BrowserProvider(injected);
  const [network, balanceWei] = await Promise.all([
    browserProvider.getNetwork(),
    browserProvider.getBalance(address),
  ]);
  return {
    chainId: Number(network.chainId),
    balanceAvax: Number(formatEther(balanceWei)).toFixed(4),
  };
}

export async function switchToAvalancheFuji(): Promise<void> {
  const { provider: injected } = getInjectedProvider();
  if (!injected) {
    throw new Error('No wallet provider detected.');
  }

  try {
    await injected.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: AVALANCHE_FUJI.chainIdHex }],
    });
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    // 4902: Unrecognized chain ID — prompt user to add Avalanche Fuji C-Chain
    if (code === 4902) {
      await injected.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: AVALANCHE_FUJI.chainIdHex,
            chainName: AVALANCHE_FUJI.chainName,
            rpcUrls: [AVALANCHE_FUJI.rpcUrl],
            blockExplorerUrls: [AVALANCHE_FUJI.explorerUrl],
            nativeCurrency: AVALANCHE_FUJI.nativeCurrency,
          },
        ],
      });
      return;
    }
    throw err;
  }
}

export function shortenAddress(address: string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
