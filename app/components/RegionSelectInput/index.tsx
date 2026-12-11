import { useMemo } from 'react';
import {
    SelectInput,
    type SelectInputProps,
} from '@ifrc-go/ui';
import { isNotDefined } from '@togglecorp/fujs';
import { gql } from 'urql';

import {
    AdminAreaLevel,
    type AdminAreasQuery,
    useAdminAreasQuery,
} from '#generated/types/graphql';
import useUserRegionId from '#hooks/useUserRegionId';
import {
    idSelector,
    nameSelector,
} from '#utils/utils';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const REGION_QUERY = gql`
    query AdminAreas($filters: AdminAreaFilter) {
        adminAreas(filters: $filters) {
            results {
                centroidLat
                centroidLon
                id
                level
                levelDisplay
                name
                parentId
                pcode
            }
            totalCount
        }
    }
`;
export type RegionItem = NonNullable<AdminAreasQuery['adminAreas']['results']>[number];

type Props<NAME> = SelectInputProps<
    string,
    NAME,
    RegionItem,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    any,
    'value' | 'name' | 'options' | 'keySelector' | 'labelSelector'
> & {
    className?: string;
    name: NAME;
    value: string | undefined | null;
    onChange: (
        newValue: string | undefined,
        name: NAME,
        option: RegionItem | undefined,
    ) => void;
};

function RegionSelectInput<const NAME>(props: Props<NAME>) {
    const {
        className,
        name,
        value,
        onChange,
        disabled,
        readOnly,
        placeholder = 'Select region',
        ...otherProps
    } = props;

    // NOTE: Regional users can only see data of their own region
    const userRegionId = useUserRegionId();

    const [{ data, fetching }] = useAdminAreasQuery({
        variables: {
            filters: {
                level: AdminAreaLevel.Region,
            },
        },
    });

    const regions = useMemo(() => {
        const allRegions = data?.adminAreas.results;
        if (isNotDefined(userRegionId)) {
            return allRegions;
        }
        return allRegions?.filter((region) => region.id === userRegionId);
    }, [data, userRegionId]);

    return (
        <SelectInput
            // eslint-disable-next-line react/jsx-props-no-spreading
            {...otherProps}
            className={className}
            name={name}
            options={regions}
            keySelector={idSelector}
            labelSelector={nameSelector}
            value={userRegionId ?? value}
            onChange={onChange}
            disabled={disabled || fetching || !!userRegionId}
            readOnly={readOnly || !!userRegionId}
            placeholder={placeholder}
        />
    );
}

export default RegionSelectInput;
