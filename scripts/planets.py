"""Render the three original spherical maps for NOVA. Optional artwork tool.

Run locally with Python, Pillow, NumPy and SciPy. The resulting lossless WebP
files are checked in, so normal builds need only Node and do not run this script.
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = Path(__file__).resolve().parents[1] / 'src' / 'art'
SIZE = 832

def rgb(code):
    return np.array(list(bytes.fromhex(code)), np.float32)

def clip(a):
    return np.clip(a, 0., 1.)

def smooth(a, b, v):
    f = clip((v-a) / (b-a))
    return f*f*(3-2*f)

def mix(lo, hi, value):
    return lo+(hi-lo)*value[..., None]

def render(seed):
    random = np.random.default_rng(60723+seed)
    def turbulence(polys, u=None, v=None):
        # Coordinate noise on warped fields keeps shorelines coherent down to
        # the size of individual rocky islands. Polys specify (grid, weight).
        field = np.zeros((SIZE, SIZE), np.float32)
        for resolution, amplitude in polys:
            plane = random.standard_normal((resolution, resolution), dtype=np.float32)
            field += map_coordinates(plane, ((y if v is None else v)*resolution/2,
                                             (x if u is None else u)*resolution/2),
                                     mode='grid-wrap', order=3)*amplitude
        return field
    r = (np.arange(SIZE, dtype=np.float32)+.5-SIZE/2) / (SIZE/2-8)
    x, y = np.meshgrid(r, r)
    distance = np.hypot(x, y)
    z = clip(1-distance**2)**.5
    # Orthographic projection. The visible limb narrows with the local normal.
    u = x/(.71+.29*z)
    v = y/(.71+.29*z)
    pole = x*.32 + y*.866 + z*.38
    light = clip(-.63*x - .74*y + .24*z)
    sky = clip(-.45*x-.61*y+.64*z)
    sea = turbulence([(8,.54),(13,.28),(33,.135)],u,v)
    twist = turbulence([(6,.48),(16,.24),(26,.125),(107,.042)],u,v)
    bend = sea*.09+twist*.095
    height = turbulence([(5,.65),(12,.43),(25,.29),(48,.16),(99,.092),(201,.062),(405,.036)],
                        u+twist*.23, v+bend)
    grain = turbulence([(47,.18),(94,.3),(197,.25),(353,.22),(592,.18)])
    if seed == 0:
        # Sunlit sandstone and glassy seas. Small cities live near the coast.
        coast = smooth(-.19,-.14,height)
        wood = mix(rgb('65d7c1'),rgb('1b5c98'),smooth(-.20,-1.24,height))
        land = mix(rgb('feebac'),rgb('c08b5f'),smooth(-.13,.66,height))
        land = mix(land,rgb('975038'),clip(height*.75+grain*.38))
        base = mix(wood,land,coast)
        base = mix(base,rgb('fff6e0'),smooth(.72,1.01,abs(pole)+.049*grain+.1*height))
        bumps = height*coast*.88
        atmosphere = rgb('ffdc85')
        shine = (1-coast)*clip(-.30*x-.42*y+.856*z)**44
        lights = smooth(.47,1.02,grain)*np.exp(-np.abs(height+.09)*5.)
        emissive = lights[...,None]*rgb('ffd282')*1.5
        dark = rgb('121d4a')
    elif seed == 1:
        # Polar shelf and veins of luminous, open water between drifting floes.
        ridge = np.sin(pole*19+height*1.4+sea*1.2)
        level = height-.15*ridge-.24*sea+.3*abs(pole)
        ice = smooth(.04,.15,level)
        base = mix(rgb('15347f'),rgb('38dfed'),smooth(-1.16,.20,level))
        base = mix(base,mix(rgb('8bdaff'),rgb('fbffff'),clip(height*.77+.36*grain)),ice)
        cracks = np.exp(-np.abs(level-.04)*21.)
        emissive = (cracks*.53+smooth(.15,.85,grain)*.09)[...,None]*rgb('70ffff')
        bumps = height*ice*.96
        atmosphere = rgb('5ff8ff')
        dark = rgb('0c2054')
        shine = clip(-.33*x-.43*y+.836*z)**51*.75
    else:
        # Dry basalt ridges split by hot, branching fissures.
        rock = np.abs(height-.08+twist*.22)
        fissure = np.exp(-rock*37.)*smooth(-.78,.18,sea+.3*grain)
        plates = np.sin(rock*5.2-grain*.6)*.15+.4*grain
        base = mix(rgb('522037'),rgb('e96e47'),clip(rock*.77+plates))
        base = mix(base,rgb('ffd481'),clip(fissure*1.94))
        emissive = (clip(fissure*3.22)*.77+gaussian_filter(fissure,3)*.65)[...,None]*rgb('ff6431')
        emissive += (fissure**2)[...,None]*rgb('ffcc56')
        bumps = rock*.82
        atmosphere = rgb('ff9a66')
        dark = rgb('231434')
        shine = clip(-.32*x-.42*y+.836*z)**47*.27
    # Shallow relief with a warm key light and reflected pale blue light.
    sy, sx = np.gradient(gaussian_filter(bumps, .64))
    diffuse = clip(light+(sx+sy)*1.92*light**.42)
    illumination = diffuse**.65*.94+sky**3*.23
    surface = base*(.11+illumination[...,None])+emissive
    surface += shine[..., None]*rgb('fffde1')*.81
    # Wind bands follow a tilted rotation axis. Two directional streams give
    # the white cloud deck structure without covering the surface details.
    curve = pole+.141*sea+.076*twist
    streams = turbulence([(10,.56),(22,.32),(41,.27),(79,.16),(154,.115),(306,.062)],
                         u*.63+twist*.055,curve*2.15+bend*.25)
    wind = smooth(.35,1.45,streams+grain*.32)*(.78 if seed!=2 else .3)
    clouds = rgb('fff9ee') if seed!=2 else rgb('ffaa64')
    surface = mix(surface,clouds*(.16+light[...,None]**.68*1.04),wind)
    surface += dark*(1-sky[...,None]**.5)*.72
    limb = (1-z)**1.72
    scattered = (limb*(.18+light*.85)+(1-z)**6*.48)
    surface = mix(surface,atmosphere,clip(scattered)*.78)
    surface += ((1-z)**4*(.05+light))[:, :, None]*rgb('fff5cd')*.84
    alpha = 255*smooth(1.002,.998,distance)
    image = np.dstack((np.clip(surface,0,255),alpha)).round().astype('uint8')
    Image.fromarray(image).save(OUT/f'world{seed}.webp', lossless=True,method=5)

if __name__ == '__main__':
    for world in range(3):
        render(world)
