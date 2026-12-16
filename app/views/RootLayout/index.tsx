import {
    use,
    useEffect,
    useRef,
} from 'react';
import {
    Outlet,
    useLocation,
} from 'react-router';
import {
    _cs,
    isDefined,
} from '@togglecorp/fujs';
import { gql } from 'urql';

import GlobalFooter from '#components/Footer';
import Navbar from '#components/Navbar';
import { api } from '#config';
import { GoContextProvider } from '#contexts/GoContext';
import UserContext from '#contexts/UserContext';
import { useMeQuery } from '#generated/types/graphql';
import usePortalAccessDenied from '#hooks/usePortalAccessDenied';
import routes from '#root/config/routes';

import styles from './styles.module.css';

const fetchHealth = fetch(`${api}/health-check/?format=json`, {
    method: 'GET',
    credentials: 'include',
})
    .then((res) => res.json());

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const ME_QUERY = gql`
    query Me {
        me {
    role
    regionId
    mfaEnabled
    isActive
    id
    fullName
    email
    createdAt
    canAccessPortal
  }
    }
`;

function RootLayout() {
    use(fetchHealth);
    const { setUser, setIsAuthLoading } = use(UserContext);
    const [{ fetching, data }] = useMeQuery();
    const { handlePortalAccessDenied } = usePortalAccessDenied();
    const portalAccessDeniedHandledRef = useRef(false);

    useEffect(() => {
        if (!fetching) {
            if (isDefined(data?.me)) {
                if (data.me.canAccessPortal) {
                    setUser(data.me);
                } else if (!portalAccessDeniedHandledRef.current) {
                    portalAccessDeniedHandledRef.current = true;
                    handlePortalAccessDenied();
                }
            }
            setIsAuthLoading(false);
        }
    }, [fetching, data, setUser, setIsAuthLoading, handlePortalAccessDenied]);

    const { pathname } = useLocation();
    // NOTE: show the footer within the first screen on the login page
    const isLoginPage = pathname === routes.login.path;

    return (
        <GoContextProvider>
            <div className={_cs(styles.root, isLoginPage && styles.fitToScreen)}>
                <div className={styles.main}>
                    <Navbar />
                    <div className={styles.pageContent}>
                        <Outlet />
                    </div>
                </div>
                <GlobalFooter />
            </div>
        </GoContextProvider>
    );
}

export default RootLayout;
