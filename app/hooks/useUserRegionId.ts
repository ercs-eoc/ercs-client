import { use } from 'react';

import UserContext from '#contexts/UserContext';
import {
    isRoleAllowed,
    REGIONAL_ROLES,
} from '#root/config/routes';

/**
 * Region of the logged-in regional user (REGIONAL_ADMIN / REGIONAL_USER).
 * Region filters are fixed to this value; undefined for everyone else.
 */
function useUserRegionId() {
    const { user } = use(UserContext);

    if (!isRoleAllowed(user?.role, REGIONAL_ROLES)) {
        return undefined;
    }
    return user?.regionId ?? undefined;
}

export default useUserRegionId;
