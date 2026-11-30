# [Django] backend/addresses/zones.py
# The server decides the delivery zone. The client never sends it.

NIGER_NAMES = {'niger'}
FCT_NAMES = {'fct', 'abuja', 'fct abuja', 'federal capital territory'}


def derive_zone(country_code, state_region, city):
    if country_code.strip().upper() != 'NG':
        return 'international'

    state = state_region.strip().lower().removesuffix(' state')
    town = city.strip().lower()

    if state in NIGER_NAMES and town == 'bida':
        return 'bida_local'
    if state in NIGER_NAMES or state in FCT_NAMES:
        return 'minna_abuja_corridor'
    return 'nigeria_nationwide'