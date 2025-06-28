#include <stdio.h>
#include <string.h>
#include <ctype.h>
#include <semaphore.h>
#include "dungeon_info.h"
#include "dungeon_settings.h"
#include <sys/mman.h>
#include <fcntl.h>

struct Dungeon *dungeon;
sem_t *lever;

