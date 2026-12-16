import { EmergencyResponseUnitIcon } from '@ifrc-go/icons';

import ExternalDashboardList from '#components/ExternalDashboardList';
import { DashboardPage } from '#generated/types/graphql';

function DisasterResponse() {
    return (
        <ExternalDashboardList
            page={DashboardPage.DisasterResponse}
            icon={<EmergencyResponseUnitIcon />}
            title="Disaster Response Dashboard"
            description="Disaster response capacity and activities across regions"
        />
    );
}

export default DisasterResponse;
