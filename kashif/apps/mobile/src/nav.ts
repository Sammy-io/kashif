import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { Cheque, Dir, Txn } from '@kashif/core';
import type { Option } from './store';

export type Routes = {
  Tabs: undefined | { screen: 'Home' | 'Money' | 'Decide' | 'Cheques' | 'More' };
  Txn: { dir: Dir; item?: Txn };
  Cheque: { dir: Dir; item?: Cheque };
  Compare: { a?: Option; b?: Option } | undefined;
  Reports: undefined;
  Settings: undefined;
};
export const useNav = () => useNavigation<NavigationProp<Routes>>();
