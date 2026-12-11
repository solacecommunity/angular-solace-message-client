import {TopicMatcher} from './topic-matcher';

describe('SolaceMessageClient', () => {

  it('should not match a `undefined` topic', () => {
    expect(new TopicMatcher('a/b/c').matches(undefined)).toBe(false);
  });

  it('should not match an empty topic', () => {
    expect(new TopicMatcher('a/b/c').matches('')).toBe(false);
  });

  it('should match when publishing a message to the exact topic \'a\'', () => {
    expect(new TopicMatcher('a').matches('a')).toBe(true);
  });

  it('should match when publishing a message to the topic with #share and #noexport', () => {
    expect(new TopicMatcher('#share/sharename/a').matches('a')).toBe(true);
    expect(new TopicMatcher('#share/sharename/a').matches('b')).toBe(false);

    expect(new TopicMatcher('#noexport/a').matches('a')).toBe(true);
    expect(new TopicMatcher('#noexport/a').matches('b')).toBe(false);

    expect(new TopicMatcher('#noexport/#share/sharename/a').matches('a')).toBe(true);
    expect(new TopicMatcher('#noexport/#share/sharename/a').matches('b')).toBe(false);

    expect(new TopicMatcher('#share/sharename/a/*/b').matches('a/x/b')).toBe(true);
    expect(new TopicMatcher('#share/sharename/a/*/b').matches('a/x/c')).toBe(false);

    expect(new TopicMatcher('#noexport/a/*/b').matches('a/x/b')).toBe(true);
    expect(new TopicMatcher('#noexport/a/*/b').matches('a/x/c')).toBe(false);

    expect(new TopicMatcher('#noexport/#share/sharename/a/*/b').matches('a/x/b')).toBe(true);
    expect(new TopicMatcher('#noexport/#share/sharename/a/*/b').matches('a/x/c')).toBe(false);

    expect(new TopicMatcher('#share/sharename/a/>').matches('a/x/b/z')).toBe(true);
    expect(new TopicMatcher('#share/sharename/a/>').matches('b/x/b/z')).toBe(false);

    expect(new TopicMatcher('#noexport/a/>').matches('a/x/b/z')).toBe(true);
    expect(new TopicMatcher('#noexport/a/>').matches('b/x/b/z')).toBe(false);

    expect(new TopicMatcher('#noexport/#share/sharename/a/>').matches('a/x/b/z')).toBe(true);
    expect(new TopicMatcher('#noexport/#share/sharename/a/b').matches('a/c')).toBe(false);
  });

  it('should match when publishing a message to the exact topic \'a/b\'', () => {
    expect(new TopicMatcher('a/b').matches('a/b')).toBe(true);
  });

  it('should match when publishing a message to the exact topic \'a/b/c\'', () => {
    expect(new TopicMatcher('a/b/c').matches('a/b/c')).toBe(true);
  });

  it('should not match the subscription topic \'a/b/c\' when published to the topic \'a\'', () => {
    expect(new TopicMatcher('a/b/c').matches('a')).toBe(false);
  });

  it('should not match the subscription topic \'a/b/c\' when published to the topic \'a/b\'', () => {
    expect(new TopicMatcher('a/b/c').matches('a/b')).toBe(false);
  });

  it('should not match the subscription topic \'a/b/c\' when published to the topic \'a/b/c/d\'', () => {
    expect(new TopicMatcher('a/b/c').matches('a/b/c/d')).toBe(false);
  });

  it('should fulfill examples at https://docs.solace.com/Messaging/Wildcard-Charaters-Topic-Subs.htm', () => {
    expect(new TopicMatcher('animals/domestic/*').matches('animals/domestic/cats')).toBe(true);
    expect(new TopicMatcher('animals/domestic/*').matches('animals/domestic/dogs')).toBe(true);
    expect(new TopicMatcher('animals/domestic/*').matches('animals/domestic/dogs/beagles')).toBe(false);

    expect(new TopicMatcher('animals/*/cats/*').matches('animals/domestic/cats/persian')).toBe(true);
    expect(new TopicMatcher('animals/*/cats/*').matches('animals/wild/cats/leopard')).toBe(true);
    expect(new TopicMatcher('animals/*/cats/*').matches('animals/domestic/cats/persian/grey')).toBe(false);
    expect(new TopicMatcher('animals/*/cats/*').matches('animals/domestic/dogs/beagles')).toBe(false);

    expect(new TopicMatcher('animals/domestic/dog*').matches('animals/domestic/dog')).toBe(true);
    expect(new TopicMatcher('animals/domestic/dog*').matches('animals/domestic/doggy')).toBe(true);
    expect(new TopicMatcher('animals/domestic/dog*').matches('animals/domestic/dog/beagle')).toBe(false);
    expect(new TopicMatcher('animals/domestic/dog*').matches('animals/domestic/cat')).toBe(false);

    expect(new TopicMatcher('animals/domestic/>').matches('animals/domestic/cats')).toBe(true);
    expect(new TopicMatcher('animals/domestic/>').matches('animals/domestic/dogs/beagles')).toBe(true);
    expect(new TopicMatcher('animals/domestic/>').matches('animals')).toBe(false);
    expect(new TopicMatcher('animals/domestic').matches('animals')).toBe(false);
    expect(new TopicMatcher('animals/Domestic').matches('animals')).toBe(false);

    expect(new TopicMatcher('animals/*/cats/>').matches('animals/domestic/cats/tabby/grey')).toBe(true);
    expect(new TopicMatcher('animals/*/cats/>').matches('animals/wild/cats/leopard')).toBe(true);
    expect(new TopicMatcher('animals/*/cats/>').matches('animals/domestic/dogs/beagles')).toBe(false);

    expect(new TopicMatcher('my/test/*').matches('my/test/topic')).toBe(true);
    expect(new TopicMatcher('my/test/*').matches('My/Test/Topic')).toBe(false);
    expect(new TopicMatcher('my/test/*').matches('my/test')).toBe(false);

    expect(new TopicMatcher('animals/red*/wild').matches('animals/red/wild')).toBe(true);
    expect(new TopicMatcher('animals/red*/wild').matches('animals/reddish/wild')).toBe(true);

    expect(new TopicMatcher('animals/*bro').matches('animals/*bro')).toBe(true);
    expect(new TopicMatcher('animals/*bro').matches('animals/bro')).toBe(false);
    expect(new TopicMatcher('animals/*bro').matches('animals/xbro')).toBe(false);

    expect(new TopicMatcher('animals/br*wn').matches('animals/br*wn')).toBe(true);
    expect(new TopicMatcher('animals/br*wn').matches('animals/brown')).toBe(false);
    expect(new TopicMatcher('animals/br*wn').matches('animals/brwn')).toBe(false);
    expect(new TopicMatcher('animals/br*wn').matches('animals/brOOwn')).toBe(false);
  });
});
