import {
    use,
    useState,
} from 'react';
import {
    useLocation,
    useNavigate,
} from 'react-router';
import {
    Button,
    DropdownMenu,
    Heading,
    Image,
    ListView,
    Modal,
    NavigationTabList,
    PageContainer,
} from '@ifrc-go/ui';
import { gql } from 'urql';

import DropdownMenuItem from '#components/DropdownMenuItem';
import Link from '#components/Link';
import NavLink from '#components/NavLink';
import UserContext from '#contexts/UserContext';
import { useLogoutMutation } from '#generated/types/graphql';
import useAlert from '#hooks/useAlert';
import useAuth from '#hooks/useAuth';
import Logo from '#resources/image/logo.png';
import routes from '#root/config/routes';

import styles from './styles.module.css';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const LOGOUT_MUTATION = gql`
    mutation Logout {
        logout
    }
`;

function Navbar() {
    const [{ fetching: logoutPending }, triggerLogout] = useLogoutMutation();
    const { user, removeUserAuth } = use(UserContext);
    const { isAuthenticated, isAuthLoading } = useAuth();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const isLoginPage = pathname === routes.login.path;
    const alert = useAlert();
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

    const handleLogoutConfirmShow = () => {
        setShowLogoutConfirm(true);
    };

    const handleLogoutConfirmClose = () => {
        setShowLogoutConfirm(false);
    };

    const handleLogin = () => {
        navigate('/login');
    };

    const handleLogout = async () => {
        await triggerLogout({});
        setShowLogoutConfirm(false);
        removeUserAuth();
        alert.show('Logout successful!', { variant: 'success' });
    };
    return (
        <nav className={styles.navbar}>
            <PageContainer
                className={styles.top}
                contentClassName={styles.topContent}
            >
                <ListView
                    withSpaceBetweenContents
                >
                    <Link
                        to="home"
                    >
                        <ListView spacing="sm">
                            <Image
                                src={Logo}
                                className={styles.icon}
                                withoutBackground
                            />
                            <Heading
                                level={4}
                            >
                                ERCS EOC
                            </Heading>
                        </ListView>
                    </Link>
                    {!isAuthLoading && (!isAuthenticated
                        ? !isLoginPage && (
                            <Button
                                name="login"
                                styleVariant="filled"
                                onClick={handleLogin}
                            >
                                Login
                            </Button>
                        )
                        : (
                            <DropdownMenu
                                className={styles.userDropdown}
                                label={user?.fullName || user?.email}
                                labelStyleVariant="transparent"
                                preferredPopupWidth={16}
                            >
                                <DropdownMenuItem
                                    type="button"
                                    name="logout"
                                    onClick={handleLogoutConfirmShow}
                                >
                                    Logout
                                </DropdownMenuItem>
                            </DropdownMenu>
                        ))}
                </ListView>
            </PageContainer>
            <PageContainer
                contentClassName={styles.bottom}
            >
                <NavigationTabList
                    styleVariant="nav"
                    spacing="2xl"
                >
                    <NavLink
                        to="home"
                    >
                        Home
                    </NavLink>
                    <NavLink
                        to="ourWork"
                        navigateTo="emergencyResponse"
                    >
                        Our work
                    </NavLink>
                    <NavLink
                        to="preparedness"
                        navigateTo="emergencyAlert"
                    >
                        Preparedness
                    </NavLink>
                    <NavLink
                        to="dataAndReport"
                    >
                        Data & Report
                    </NavLink>
                    <NavLink
                        to="pmer"
                    >
                        PMER
                    </NavLink>
                    <NavLink
                        to="capacityAndResources"
                    >
                        Capacity & Resources
                    </NavLink>
                    {/* NOTE: NavLink hides links based on route visibility and allowedRoles */}
                    <NavLink
                        to="teamList"
                    >
                        Teams
                    </NavLink>
                    <NavLink
                        to="galleries"
                    >
                        Galleries
                    </NavLink>
                </NavigationTabList>
            </PageContainer>
            {showLogoutConfirm && (
                <Modal
                    heading="Logout"
                    size="sm"
                    onClose={handleLogoutConfirmClose}
                    footerActions={(
                        <ListView spacing="sm">
                            <Button
                                name={undefined}
                                onClick={handleLogoutConfirmClose}
                                disabled={logoutPending}
                            >
                                Cancel
                            </Button>
                            <Button
                                name={undefined}
                                styleVariant="filled"
                                onClick={handleLogout}
                                disabled={logoutPending}
                            >
                                {logoutPending ? 'Logging out' : 'Logout'}
                            </Button>
                        </ListView>
                    )}
                >
                    Are you sure you want to log out?
                </Modal>
            )}
        </nav>
    );
}

export default Navbar;
