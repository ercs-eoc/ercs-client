import { useEffect } from 'react';
import {
    Navigate,
    Outlet,
    useMatches,
} from 'react-router';

import PreloadMessage from '#components/PreloadMessage';
import useAlert from '#hooks/useAlert';
import useAuth from '#hooks/useAuth';
import {
    isRoleAllowed,
    type RouteConfig,
} from '#root/config/routes';

function PrivateLayout() {
    const { isAuthenticated, isAuthLoading, role } = useAuth();
    const matches = useMatches();
    const alert = useAlert();

    const isAllowed = matches.every(
        ({ handle }) => isRoleAllowed(
            role,
            (handle as Pick<RouteConfig, 'allowedRoles'> | undefined)?.allowedRoles,
        ),
    );
    const isAccessDenied = !isAuthLoading && isAuthenticated && !isAllowed;

    useEffect(() => {
        if (isAccessDenied) {
            alert.show(
                'Your account doesn\'t have access to this page.',
                {
                    name: 'route-access-denied',
                    variant: 'danger',
                },
            );
        }
    }, [isAccessDenied, alert]);

    if (isAuthLoading) {
        return <PreloadMessage>Checking user session...</PreloadMessage>;
    }

    if (!isAuthenticated || !isAllowed) {
        return <Navigate to="/" />;
    }
    return (
        <Outlet />
    );
}

export default PrivateLayout;
