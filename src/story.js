// Each stop has a chapter, date, place, caption and visible spacecraft label.
export const chapters=['Low Earth Orbit','The Moon','Venus & Mars','The Outer Planets','Small Worlds','Interstellar Space']
export const forks={
 moon:[['Eagle • First landing','eagle'],['Luna • The far side','luna'],['Apollo 8 • Earthrise','rise']],
 small:[['New Horizons • Pluto','pluto'],['Rosetta • Comet 67P','comet'],['OSIRIS-REx • Bennu & Ryugu','bennu']]
}
export const stops={
 start:[1,'1957','Low Earth\nOrbit','A polished sphere sends a radio pulse around the world. Sputnik 1 becomes Earth’s first artificial satellite.','Sputnik 1'],
 vostok:[1,'1961','One orbit','Yuri Gagarin circles Earth aboard Vostok 1. His 108-minute flight opens space to human travellers.','Vostok 1'],
 moon:[2,'1959 – 1969','The Moon','Choose a lunar trajectory to continue.'],
 eagle:[2,'1969','Sea of\nTranquility','Eagle settles into lunar dust. Neil Armstrong and Buzz Aldrin become the first people to walk on another world.','Eagle • LM-5'],
 luna:[2,'1959','The far side','Luna 2 strikes the Moon. Weeks later, Luna 3 develops film in space and transmits the first pictures of the hidden hemisphere.','Luna 2'],
 rise:[2,'1968','Earthrise','As Apollo 8 rounds the Moon, a blue Earth rises above the grey horizon. Bill Anders captures the view on film.','Apollo capsule • Apollo 10 scan'],
 venus:[3,'1970','Venus','Through clouds of sulfuric acid, Venera 7 reaches the ground and sends the first data from the surface of another planet.','Venera 7'],
 mars:[3,'1976','Chryse\nPlanitia','Viking 1 opens a window onto Mars. Its cameras reveal a field of rocks beneath a pale, dusty sky.','Viking 1'],
 jupiter:[4,'1979','Jupiter','The Voyagers sweep past Jupiter. A plume on its moon Io reveals active volcanoes beyond Earth.','Voyager 1'],
 ice:[4,'1986 – 1989','Ice giants','Voyager 2 flies past Uranus, then Neptune. At the edge of the planetary system it finds storms and supersonic winds.','Voyager 2'],
 saturn:[4,'2004 – 2017','Saturn','Cassini spends thirteen years exploring Saturn. Its companion Huygens descends through Titan’s haze and lands among rounded pebbles.','Cassini'],
 small:[5,'2014 – 2023','Small worlds','Choose a flyby, a comet rendezvous or a sample return.'],
 pluto:[5,'2015','Pluto','New Horizons races past Pluto. What looked like a point of light resolves into mountains of water ice and flowing nitrogen glaciers.','New Horizons'],
 comet:[5,'2014','Comet 67P','Rosetta matches a comet’s orbit around the Sun. Philae bounces twice before coming to rest on its dark surface.','Rosetta'],
 bennu:[5,'2018 – 2023','Bennu &\nRyugu','OSIRIS-REx touches Bennu. Like Hayabusa2 at Ryugu, it gathers fragments of the early Solar System and brings them home.','OSIRIS-REx'],
 end:[6,'2012 / 2018','Interstellar\nSpace','Voyager 1 and 2 cross the heliopause, where the solar wind gives way to interstellar plasma.','Voyager 1']
}
export function route(a,b){let path=["start","vostok","moon"];if(a)path.push(a,"venus","mars","jupiter","ice","saturn","small");if(a&&b)path.push(b,"end");return path}
