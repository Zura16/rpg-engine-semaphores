CC = gcc
CFLAGS = -Wall -Wextra -pedantic
LDFLAGS = -lrt -pthread

all: game barbarian wizard rogue

game: game.c dungeon.o
	$(CC) $(CFLAGS) -o game game.c dungeon.o $(LDFLAGS)

barbarian: barbarian.c
	$(CC) $(CFLAGS) -o barbarian barbarian.c $(LDFLAGS)

wizard: wizard.c
	$(CC) $(CFLAGS) -o wizard wizard.c $(LDFLAGS)

rogue: rogue.c
	$(CC) $(CFLAGS) -o rogue rogue.c $(LDFLAGS)

clean:
	rm -f game barbarian wizard rogue
