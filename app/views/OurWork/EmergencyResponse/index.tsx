import { InspectIcon } from '@ifrc-go/icons';

import ExternalDashboardList from '#components/ExternalDashboardList';
import { DashboardPage } from '#generated/types/graphql';

function EmergencyResponse() {
    return (
        <ExternalDashboardList
            page={DashboardPage.EmergencyResponse}
            icon={<InspectIcon />}
            title="Emergency Response Overview Dashboard"
            description="Overview of ongoing emergency response operations across regions"
        />
    );
}

export default EmergencyResponse;
