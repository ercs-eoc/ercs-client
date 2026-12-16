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
// can't use the Portal; end it so the user is not left half-logged-in.
// Safety net; currently every role can access the portal (see backend portal_roles())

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
