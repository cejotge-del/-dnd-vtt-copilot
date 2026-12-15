export type Coin='KM'|'SM'|'GM'|'PM';
export type Wallet=Record<Coin,number>;
export const COIN_VALUE:Wallet={KM:1,SM:10,GM:100,PM:1000};
export function normalizeWallet(value:unknown):Wallet{const v=value&&typeof value==='object'?value as Record<string,unknown>:{};return Object.fromEntries((Object.keys(COIN_VALUE) as Coin[]).map(k=>[k,typeof v[k]==='number'&&Number.isSafeInteger(v[k])&&Number(v[k])>=0?Number(v[k]):0])) as Wallet}
export function copperTotal(wallet:Wallet){return (Object.keys(COIN_VALUE) as Coin[]).reduce((n,k)=>n+wallet[k]*COIN_VALUE[k],0)}
