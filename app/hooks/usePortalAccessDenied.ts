import {
    use,
    useCallback,
    useMemo,
} from 'react';

import UserContext from '#contexts/UserContext';
import { useLogoutMutation } from '#generated/types/graphql';
import useAlert from '#hooks/useAlert';
import { PORTAL_ACCESS_DENIED_MESSAGE } from '#utils/constants';

// NOTE: The backend may already have created a session for a user whose role
// can't use the Portal; end it so the user is not left half-logged-in

// NOTE: Currently no user reaches this. The backend's portal_roles() includes
// every role (Super Admin, HQ, PMER, Regional Admin, Regional User) and role is
// required, so canAccessPortal is always true. Kept as a safety net in case a
// role is added or removed from portal access later.

function usePortalAccessDenied() {
    const { removeUserAuth } = use(UserContext);
    const alert = useAlert();
    const [{ fetching: pending }, triggerLogout] = useLogoutMutation();

    const handlePortalAccessDenied = useCallback(async () => {
        await triggerLogout({});
        removeUserAuth();
        alert.show(PORTAL_ACCESS_DENIED_MESSAGE, { variant: 'danger' });
    }, [triggerLogout, removeUserAuth, alert]);

    return useMemo(
        () => ({ handlePortalAccessDenied, pending }),
        [handlePortalAccessDenied, pending],
    );
}

export default usePortalAccessDenied;
