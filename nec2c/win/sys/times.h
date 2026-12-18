/* Antenero: reemplazo mínimo de <sys/times.h> para Windows (solo se usa para medir tiempos). */
#include <time.h>
struct tms { clock_t tms_utime, tms_stime, tms_cutime, tms_cstime; };
static inline clock_t times(struct tms *t) { t->tms_utime = clock(); t->tms_stime = t->tms_cutime = t->tms_cstime = 0; return t->tms_utime; }
#define _SC_CLK_TCK 2
static inline long sysconf(int nombre) { (void)nombre; return CLOCKS_PER_SEC; }
