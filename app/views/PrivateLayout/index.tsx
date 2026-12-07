import {
    Navigate,
    Outlet,
    useMatches,
} from 'react-router';

import PreloadMessage from '#components/PreloadMessage';
import useAuth from '#hooks/useAuth';
import type { RouteConfig } from '#root/config/routes';

function PrivateLayout() {
    const { isAuthenticated, isAuthLoading, role } = useAuth();
    const matches = useMatches();

    if (isAuthLoading) {
        return <PreloadMessage>Checking user session...</PreloadMessage>;
    }

    const deniedRoles = matches.flatMap(
        ({ handle }) => (handle as Pick<RouteConfig, 'deniedRoles'> | undefined)?.deniedRoles ?? [],
    );

    if (!isAuthenticated || (role && deniedRoles.includes(role))) {
        return <Navigate to="/" />;
    }
    return (
        <Outlet />
    );
}

export default PrivateLayout;
