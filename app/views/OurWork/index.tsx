import { Outlet } from 'react-router';
import {
    InspectIcon,
    MapIcon,
} from '@ifrc-go/icons';
import {
    ListView,
    NavigationTabList,
} from '@ifrc-go/ui';

import KoboKeyFigures from '#components/KoboKeyFigures';
import NavigationTab from '#components/NavigationTab';
import Page from '#components/Page';

function OurWork() {
    return (
        <Page
            title="Our Work"
            heading="National EOC Operations"
            description="Comprehensive operational intelligence and emergency coordination dashboards"
            info={<KoboKeyFigures />}
        >
            <ListView
                layout="block"
                spacing="xl"
            >
                <NavigationTabList>
                    <NavigationTab
                        to="emergencyResponse"
                    >
                        <ListView
                            spacing="2xs"
                            withCenteredContents
                        >
                            <InspectIcon />
                            <span>
                                Emergency Response
                            </span>
                        </ListView>
                    </NavigationTab>
                    <NavigationTab
                        to="projectMapping"
                    >
                        <ListView
                            spacing="2xs"
                            withCenteredContents
                        >
                            <MapIcon />
                            <span>
                                Project Mapping
                            </span>
                        </ListView>
                    </NavigationTab>

                </NavigationTabList>
                <Outlet />
            </ListView>
        </Page>
    );
}

export default OurWork;
