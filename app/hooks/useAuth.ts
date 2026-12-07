import {
    use,
    useMemo,
} from 'react';
import { isDefined } from '@togglecorp/fujs';

import UserContext from '#contexts/UserContext';

function useAuth() {
    const { user, isAuthLoading } = use(UserContext);

    const isAuthenticated = isDefined(user);
    const role = user?.role;

    return useMemo(
        () => ({ isAuthenticated, isAuthLoading, role }),
        [isAuthenticated, isAuthLoading, role],
    );
}

export default useAuth;
